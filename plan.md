# Gobble-Code VS Code Extension Plan

## Deferred Items
(Per user request, these will be implemented later):
- Reverse "gobble previous section" command
- Support for non-JS/TS C-style languages (C/C++/Java etc.)
- Keybinding adjustments

---

## Scope
- Support gobbling next section for:
  - HTML/XML elements (`<tag>...</tag>`)
  - C-style curly brace blocks (`{ ... }` in JS/TS/JSX/TSX)
- Single initial command: `gobble-code.gobbleNext`
- Default keybinding: `Ctrl+Shift+G` (Windows/Linux) / `Cmd+Shift+G` (Mac)

---

## Execution Steps
1. **Project Scaffolding**
   - Run `yo code` in `/home/marius/dev/gobble-code-extension` with options:
     - Type: New Extension (TypeScript)
     - Name/Identifier: `gobble-code`
     - Description: "Gobble next code section into current wrapping element"
     - Bundler: esbuild
     - Package manager: npm
     - Initialize git: Yes

2. **Install Dependencies**
   - Runtime: `parse5` (HTML parsing), `@babel/parser` (JS/TS/JSX parsing), `@babel/traverse` (AST traversal)
   - Dev dependencies: `@types/parse5`, `@types/babel__core`, `@types/babel__traverse`

3. **Configure `package.json`**
   - Activation event: `"activationEvents": ["onCommand:gobble-code.gobbleNext"]`
   - Add contribution points:
     ```json
     "contributes": {
       "commands": [{
         "command": "gobble-code.gobbleNext",
         "title": "Gobble Next Section"
       }],
       "keybindings": [{
         "command": "gobble-code.gobbleNext",
         "key": "ctrl+shift+g",
         "mac": "cmd+shift+g",
         "when": "editorTextFocus"
       }]
     }
     ```

4. **Implement Core Logic (`src/extension.ts`)**
   - Get active text editor and cursor position; exit if unavailable
   - Route parsing by file language ID:
     - HTML/XML: Use `parse5` with `locationInfo: true` to get AST with source positions, find innermost element containing cursor
     - JS/TS/JSX/TSX: Use `@babel/parser` with appropriate plugins (JSX, TypeScript) to parse AST, find innermost `{ ... }` block containing cursor
   - Validate: Wrapping node has a closing tag/brace and a next sibling node exists
   - Calculate edits:
     - Delete original closing tag/brace from its current position
     - Insert closing tag/brace immediately after the next sibling node
   - Apply edits via `editor.edit()`, then reposition cursor to the new content end inside the wrapping element

5. **Testing**
   - Launch Extension Development Host (`F5`)
   - Test HTML example: `<p>|</p>{text}` → `<p>{text}|</p>`
   - Test C-style example: `if (x) { | } next()` → `if (x) { next() | }`
   - Verify edge cases: nested tags, no next sibling, text nodes
