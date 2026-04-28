import { computeHtmlGobble, computeBraceGobble } from '../core';

describe('HTML Gobble', () => {
  describe('basic gobble scenarios', () => {
    it('should gobble text node into paragraph', () => {
      const text = '<p></p>{text}';
      const cursorOffset = 4; // Inside <p></p>
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<p>{text}</p>');
      expect(result.newCursorOffset).toBe(13);
    });

    it('should gobble element into div', () => {
      const text = '<div></div><span>hello</span>';
      const cursorOffset = 5;
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<div><span>hello</span></div>');
    });

    it('should retain multiline formatting in HTML', () => {
      const text = '<div>\n</div>\n<p>paragraph</p>';
      const cursorOffset = 5;
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<div>\n<p>paragraph</p>\n</div>');
    });

    it('should gobble multiline element and preserve formatting', () => {
      const text = '<div>\n</div>\n<span>line1</span>\n<span>line2</span>';
      const cursorOffset = 5;
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<div>\n<span>line1</span>\n</div>\n<span>line2</span>');
    });
  });

  describe('nested elements', () => {
    it('should gobble into outer element when cursor is inside nested element', () => {
      const text = '<div><p></p></div>{text}';
      const cursorOffset = 8; // Inside <p></p>
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<div><p></p>{text}</div>');
    });

    it('should gobble into outer element when cursor is at outer level', () => {
      const text = '<div></div>{text}';
      const cursorOffset = 5;
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(true);
      expect(result.newText).toBe('<div>{text}</div>');
    });
  });

  describe('edge cases', () => {
    it('should fail when no next sibling exists', () => {
      const text = '<p></p>';
      const cursorOffset = 4;
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(false);
      expect(result.error).toContain('No next sibling');
    });

    it('should fail when cursor is before any element', () => {
      const text = '{text}<p></p>';
      const cursorOffset = 0; // Before <p>
      const result = computeHtmlGobble(text, cursorOffset);

      expect(result.success).toBe(false);
    });
  });
});

describe('Brace (JavaScript/TypeScript) Gobble', () => {
  describe('basic block gobble', () => {
    it('should gobble next statement into if block', () => {
      const text = 'if (x) {\n}\nnext();';
      const cursorOffset = 10; // Inside the block
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (x) {\n  next();\n}');
    });

    it('should gobble next statement into function block', () => {
      const text = 'function foo() {\n}\nbar();';
      const cursorOffset = 18;
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('function foo() {\n  bar();\n}');
    });

    it('should retain multiline formatting when gobbling', () => {
      const text = 'if (x) {\n}\nfunction test() {\n  const a = 1;\n  const b = 2;\n}';
      const cursorOffset = 10;
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (x) {\n  function test() {\n    const a = 1;\n    const b = 2;\n  }\n}');
    });

    it('should gobble multiline statement and preserve indentation', () => {
      const text = 'if (cond) {\n}\nconst obj = {\n  key: value,\n  key2: value2\n};';
      const cursorOffset = 12;
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (cond) {\n  const obj = {\n    key: value,\n    key2: value2\n  };\n}');
    });

    it('should gobble multiple statements and preserve formatting', () => {
      const text = 'if (x) {\n}\nconst a = 1;\nconst b = 2;';
      const cursorOffset = 10;
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (x) {\n  const a = 1;\n}\nconst b = 2;');
    });
  });

  describe('edge cases', () => {
    it('should fail when no next sibling statement exists', () => {
      const text = 'if (x) {\n}';
      const cursorOffset = 10;
      const result = computeBraceGobble(text, cursorOffset, 'javascript');

      expect(result.success).toBe(false);
      expect(result.error).toContain('No next sibling');
    });
  });
});

describe('JSX Gobble', () => {
  describe('basic JSX gobble', () => {
    it('should gobble JSX element into if block', () => {
      const text = 'if (x) {\n}\n<div>Hello</div>;';
      const cursorOffset = 10;
      const result = computeBraceGobble(text, cursorOffset, 'javascriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (x) {\n  <div>Hello</div>;\n}');
    });

    it('should gobble JSX element into function block', () => {
      const text = 'function foo() {\n}\nconst el = <Component />;';
      const cursorOffset = 18;
      const result = computeBraceGobble(text, cursorOffset, 'javascriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('function foo() {\n  const el = <Component />;\n}');
    });

    it('should gobble multiple JSX elements', () => {
      const text = 'if (cond) {\n}\n<div>First</div>;\n<div>Second</div>;';
      const cursorOffset = 12;
      const result = computeBraceGobble(text, cursorOffset, 'javascriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (cond) {\n  <div>First</div>;\n}\n<div>Second</div>;');
    });
  });

  describe('JSX with TypeScript', () => {
    it('should gobble JSX element in TSX file', () => {
      const text = 'if (x) {\n}\nconst el = <div>Hello</div>;';
      const cursorOffset = 10;
      const result = computeBraceGobble(text, cursorOffset, 'typescriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('if (x) {\n  const el = <div>Hello</div>;\n}');
    });
  });

  describe('JSX nesting', () => {
    it('should gobble text node into JSX element', () => {
      const text = 'const el = <h2><a href="test"></a>Hello</h2>;';
      const cursorOffset = 30;
      const result = computeBraceGobble(text, cursorOffset, 'typescriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('const el = <h2><a href="test">Hello</a></h2>;');
    });

    it('should gobble JSX child into parent element', () => {
      const text = 'const el = <div><span>child</span>text</div>;';
      const cursorOffset = 18;
      const result = computeBraceGobble(text, cursorOffset, 'typescriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('const el = <div><span>childtext</span></div>;');
    });

    it('should gobble complex JSX', () => {
      const text = 'const el = <><div></div><h2><a href="/">Test</a></h2></>';
      const cursorOffset = 18;
      const result = computeBraceGobble(text, cursorOffset, 'typescriptreact');

      expect(result.success).toBe(true);
      expect(result.newText).toBe('const el = <><div><h2><a href="/">Test</a></h2></div></>');
    })
  });
});
