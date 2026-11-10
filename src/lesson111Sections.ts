import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_1_LINUX_EXECUTION_V1.md?raw';

export type LessonSection = { id: string; number: number; title: string; markdown: string };

export const lesson111Sections: LessonSection[] = manuscript
  .split(/(?=^## \d+\.\s)/m)
  .map((markdown, number) => {
    const heading = /^## (\d+)\.\s+(.+)/m.exec(markdown);
    return {
      id: 'lesson111-section-' + number,
      number,
      title: heading ? heading[2] : 'Start here · Lesson overview',
      markdown
    };
  });

export { manuscript as lesson111Manuscript };
