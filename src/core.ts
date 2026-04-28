import * as parse5 from 'parse5';
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';

export interface HtmlGobbleResult {
  success: boolean;
  newText?: string;
  newCursorOffset?: number;
  error?: string;
}

export interface BraceGobbleResult {
  success: boolean;
  newText?: string;
  newCursorOffset?: number;
  error?: string;
}

export function computeHtmlGobble(text: string, cursorOffset: number): HtmlGobbleResult {
  const ast = parse5.parseFragment(text, { sourceCodeLocationInfo: true }) as any;

  const element = findInnermostHtmlElement(ast, cursorOffset);
  if (!element || !element.sourceCodeLocation || !(element.sourceCodeLocation as any).endTag) {
    return { success: false, error: 'No wrapping element found at cursor position' };
  }

  // Try to find next sibling at this level
  let nextSibling = findNextHtmlSibling(element);

  // If no sibling, try going up to parent
  let currentElement = element;
  while (!nextSibling && currentElement.parentNode) {
    currentElement = currentElement.parentNode;
    if (currentElement.sourceCodeLocation && (currentElement.sourceCodeLocation as any).endTag) {
      nextSibling = findNextHtmlSibling(currentElement);
    }
  }

  if (!nextSibling || !nextSibling.sourceCodeLocation) {
    return { success: false, error: 'No next sibling to gobble' };
  }

  const loc = currentElement.sourceCodeLocation as any;
  const nextLoc = nextSibling.sourceCodeLocation as any;
  const closingTagStart = loc.endTag.startOffset;
  const closingTagEnd = loc.endTag.endOffset;
  const nextSiblingStart = nextLoc.startOffset;
  const nextSiblingEnd = nextLoc.endOffset;
  const closingTagText = text.substring(closingTagStart, closingTagEnd);
  const nextSiblingText = text.substring(nextSiblingStart, nextSiblingEnd);

  const newText = text.substring(0, closingTagStart)
    + text.substring(closingTagEnd, nextSiblingStart)
    + nextSiblingText
    + closingTagText
    + text.substring(nextSiblingEnd);

  const newCursorOffset = nextSiblingEnd;

  return { success: true, newText, newCursorOffset };
}

function findInnermostHtmlElement(node: any, offset: number): any | null {
  if (!node.childNodes) {
    return null;
  }

  for (const child of node.childNodes) {
    if (child.sourceCodeLocation && offset >= (child.sourceCodeLocation as any).startOffset && offset <= (child.sourceCodeLocation as any).endOffset) {
      const deeper = findInnermostHtmlElement(child, offset);
      if (deeper) {
        return deeper;
      }
      return child;
    }
  }

  return null;
}

function findNextHtmlSibling(target: any): any | null {
  if (!target.parentNode) {
    return null;
  }

  const siblings = target.parentNode.childNodes;
  const targetIndex = siblings.indexOf(target);
  if (targetIndex === -1 || targetIndex >= siblings.length - 1) {
    return null;
  }

  return siblings[targetIndex + 1];
}

export function computeBraceGobble(text: string, cursorOffset: number, languageId: string): BraceGobbleResult {
  const plugins: string[] = [];
  if (['javascriptreact', 'jsx', 'typescriptreact', 'tsx'].includes(languageId)) {
    plugins.push('jsx');
  }
  if (['typescript', 'typescriptreact', 'ts', 'tsx'].includes(languageId)) {
    plugins.push('typescript');
  }

  let ast;
  try {
    ast = parse(text, {
      sourceType: 'module',
      plugins: plugins as any,
    });
  } catch {
    return { success: false, error: 'Failed to parse code' };
  }

  const blockInfo = findInnermostBlock(ast, cursorOffset);
  if (!blockInfo) {
    return { success: false, error: 'No wrapping block found at cursor position' };
  }

  const { blockPath, block } = blockInfo;

  // The block is the BlockStatement - we need to find the statement that owns this block
  const parentPath = blockPath.parentPath;
  if (!parentPath || !parentPath.parentPath) {
    return { success: false, error: 'Could not find parent statement' };
  }

  // parentPath should be the statement (e.g., IfStatement, FunctionDeclaration)
  const statementPath = parentPath;
  const grandparentPath = statementPath.parentPath;

  if (!grandparentPath || !Array.isArray(grandparentPath.node.body)) {
    return { success: false, error: 'No next sibling to gobble' };
  }

  const parentBody = grandparentPath.node.body;
  const statementIndex = parentBody.indexOf(statementPath.node);

  if (statementIndex === -1 || statementIndex >= parentBody.length - 1) {
    return { success: false, error: 'No next sibling to gobble' };
  }

  const nextSibling = parentBody[statementIndex + 1];
  if (!nextSibling || nextSibling.start === null || nextSibling.end === null) {
    return { success: false, error: 'Invalid next sibling' };
  }

  const nextSiblingText = text.substring(nextSibling.start, nextSibling.end).trim();
  const openingBracePos = block.start; // Position of '{'
  const closingBracePos = block.end - 1; // Position of '}'

  // Move nextSibling inside the block
  // newText = text[0:openingBracePos+1] + '\n  ' + nextSiblingText + text[closingBracePos+1:nextSibling.start] + '}' + text[nextSibling.end:]

  const newText = text.substring(0, openingBracePos + 1)
    + '\n  ' + nextSiblingText
    + text.substring(closingBracePos + 1, nextSibling.start)
    + '}'
    + text.substring(nextSibling.end);

  const newCursorOffset = openingBracePos + 1 + nextSiblingText.length;

  return { success: true, newText, newCursorOffset };
}

interface BlockInfo {
  blockPath: any;
  block: any;
}

function findInnermostBlock(ast: any, offset: number): BlockInfo | null {
  let result: BlockInfo | null = null;

  traverse(ast, {
    BlockStatement(path: any) {
      const node = path.node;
      if (node.start !== null && node.end !== null && offset >= node.start && offset <= node.end) {
        if (!result || (node.end - node.start) < (result.block.end - result.block.start)) {
          result = { blockPath: path, block: node };
        }
      }
    },
    ObjectExpression(path: any) {
      const node = path.node;
      if (node.start !== null && node.end !== null && offset >= node.start && offset <= node.end) {
        if (!result || (node.end - node.start) < (result.block.end - result.block.start)) {
          result = { blockPath: path, block: node };
        }
      }
    },
  });

  return result;
}
