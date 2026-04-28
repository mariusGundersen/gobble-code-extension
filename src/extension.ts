import * as vscode from 'vscode';
import { computeHtmlGobble, computeBraceGobble } from './core';

export function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand('gobble-code.gobbleNext', () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }

    const document = editor.document;
    const cursorPosition = editor.selection.active;
    const offset = document.offsetAt(cursorPosition);
    const languageId = document.languageId;

    if (['html', 'xml', 'xsl'].includes(languageId)) {
      gobbleHtml(editor, document, offset);
    } else if (['javascript', 'typescript', 'javascriptreact', 'typescriptreact', 'js', 'ts', 'jsx', 'tsx'].includes(languageId)) {
      gobbleBraces(editor, document, offset, languageId);
    } else {
      vscode.window.showInformationMessage('Gobble Code: Unsupported file type');
    }
  });

  context.subscriptions.push(disposable);
}

function gobbleHtml(editor: vscode.TextEditor, document: vscode.TextDocument, cursorOffset: number) {
  const text = document.getText();
  const result = computeHtmlGobble(text, cursorOffset);

  if (!result.success || !result.newText || !result.newCursorOffset) {
    return;
  }

  const newCursorPos = document.positionAt(result.newCursorOffset);

  editor.edit((editBuilder) => {
    editBuilder.replace(
      new vscode.Range(
        document.positionAt(0),
        document.positionAt(text.length)
      ),
      result.newText
    );
  }).then(() => {
    editor.selection = new vscode.Selection(newCursorPos, newCursorPos);
  });
}

function gobbleBraces(editor: vscode.TextEditor, document: vscode.TextDocument, cursorOffset: number, languageId: string) {
  const text = document.getText();
  const result = computeBraceGobble(text, cursorOffset, languageId);

  if (!result.success || !result.newText || !result.newCursorOffset) {
    return;
  }

  const newCursorPos = document.positionAt(result.newCursorOffset);

  editor.edit((editBuilder) => {
    editBuilder.replace(
      new vscode.Range(
        document.positionAt(0),
        document.positionAt(text.length)
      ),
      result.newText
    );
  }).then(() => {
    editor.selection = new vscode.Selection(newCursorPos, newCursorPos);
  });
}

export function deactivate() {}
