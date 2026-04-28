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
