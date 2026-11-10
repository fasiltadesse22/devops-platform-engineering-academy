import { describe, expect, it } from 'vitest';
import { emphasizeExistingNotes } from './components/StudyMarkdown';

describe('technical manuscript visual semantics',()=>{
  it('promotes existing labelled statements without changing their wording',()=>{
    const raw='**Important:** This is a real observation.\n\nA normal technical paragraph.\n\n**Prediction:** What should happen?';
    const styled=emphasizeExistingNotes(raw);
    expect(styled).toContain('> **Important:** This is a real observation.');
    expect(styled).toContain('> **Prediction:** What should happen?');
    expect(styled).toContain('A normal technical paragraph.');
    expect(styled.replaceAll(/^> /gm,'')).toBe(raw);
  });
  it('does not modify ordinary paragraphs, diagram fences or tables',()=>{
    const raw='Regular text.\n\n~~~text\n**Important:** literal output\n~~~\n\n| Field | Value |\n|---|---|\n| x | y |';
    expect(emphasizeExistingNotes(raw)).toBe(raw);
  });
});
