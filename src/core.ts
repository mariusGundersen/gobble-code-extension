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

  let element = findInnermostHtmlElement(ast, cursorOffset);
  if (!element || !element.sourceCodeLocation || !(element.sourceCodeLocation as any).endTag) {
    element = findElementBeforeOffset(ast, cursorOffset);
  }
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

  // Get the whitespace between the closing tag and the next sibling
  const betweenText = text.substring(closingTagEnd, nextSiblingStart);

  const newText = text.substring(0, closingTagStart)
    + nextSiblingText
    + betweenText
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
      if (child.nodeName === '#text') {
        return node;
      }
      const deeper = findInnermostHtmlElement(child, offset);
      if (deeper) {
        return deeper;
      }
      return child;
    }
  }

  if (node.sourceCodeLocation && offset >= (node.sourceCodeLocation as any).startOffset && offset <= (node.sourceCodeLocation as any).endOffset) {
    return node;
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

  // Find the next sibling, skipping whitespace-only text nodes
  for (let i = targetIndex + 1; i < siblings.length; i++) {
    const sibling = siblings[i];
    if (sibling.nodeName === '#text') {
      const text = sibling.value || '';
      if (text.trim() === '') {
        continue; // Skip whitespace-only text nodes
      }
    }
    return sibling;
  }

  return null;
}

function findElementBeforeOffset(node: any, offset: number): any | null {
  if (!node.childNodes) {
    return null;
  }

  let result = null;
  for (const child of node.childNodes) {
    if (child.sourceCodeLocation && (child.sourceCodeLocation as any).endOffset <= offset) {
      if (child.nodeName !== '#text' && child.sourceCodeLocation && (child.sourceCodeLocation as any).endTag) {
        result = child;
      }
      const deeper = findElementBeforeOffset(child, offset);
      if (deeper) {
        result = deeper;
      }
    }
  }

  return result;
}

function isWhitespaceNode(node: any): boolean {
  if (node.nodeName !== '#text') return false;
  const text = node.value || '';
  return text.trim() === '';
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

  // Handle JSX elements
  if (block.type === 'JSXElement') {
    return computeJsxGobble(text, cursorOffset, blockInfo.blockPath, block);
  }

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
  const closingBracePos = block.end; // Position after '}'

  // Get the indentation of the original nextSibling
  const nextSiblingIndent = getIndentation(text, nextSibling.start);

  // Adjust indentation: add 2 spaces for inside the block
  const indentedText = indentText(nextSiblingText, nextSiblingIndent + 2);

  const newText = text.substring(0, openingBracePos + 1)
    + '\n' + indentedText
    + '\n' + ' '.repeat(nextSiblingIndent)
    + '}'
    + text.substring(nextSibling.end);

  const newCursorOffset = openingBracePos + 1 + indentedText.length;

  return { success: true, newText, newCursorOffset };
}

function computeJsxGobble(text: string, cursorOffset: number, jsxPath: any, jsxElement: any): BraceGobbleResult {
  const openingElement = jsxElement.openingElement;
  const closingElement = jsxElement.closingElement;

  if (!openingElement || !closingElement || openingElement.start === null || closingElement.end === null) {
    return { success: false, error: 'Invalid JSX element' };
  }

  // Get the parent element's children (where this element is a child)
  const parentPath = jsxPath.parentPath;
  if (!parentPath || !parentPath.node || !Array.isArray(parentPath.node.children)) {
    return { success: false, error: 'No parent element found' };
  }

  const parentChildren = parentPath.node.children;
  const elementIndex = parentChildren.indexOf(jsxElement);
  if (elementIndex === -1 || elementIndex >= parentChildren.length - 1) {
    return { success: false, error: 'No next sibling to gobble' };
  }

  const nextSibling = parentChildren[elementIndex + 1];
  if (!nextSibling || nextSibling.start === null || nextSibling.end === null) {
    return { success: false, error: 'Invalid next sibling' };
  }

  const nextSiblingText = text.substring(nextSibling.start, nextSibling.end);
  const closingTagStart = closingElement.start;
  const closingTagEnd = closingElement.end;

  const newText = text.substring(0, closingTagStart)
    + nextSiblingText
    + text.substring(closingTagEnd, nextSibling.start)
    + text.substring(closingTagStart, closingTagEnd)
    + text.substring(nextSibling.end);

  const newCursorOffset = closingTagStart + nextSiblingText.length;
  return { success: true, newText, newCursorOffset };
}


function getIndentation(text: string, pos: number): number {
  let indent = 0;
  let i = pos - 1;
  while (i >= 0 && (text[i] === ' ' || text[i] === '\t')) {
    if (text[i] === ' ') indent++;
    i--;
  }
  return indent;
}

function indentText(text: string, indent: number): string {
  const lines = text.split('\n');
  const indentStr = ' '.repeat(indent);
  return lines.map(line => indentStr + line).join('\n');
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
    JSXElement(path: any) {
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
