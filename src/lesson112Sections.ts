import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_2_PROCESS_IDENTITY_V1.md?raw';
import type { LessonSection } from './lesson111Sections';
export const lesson112Manuscript = manuscript;
export const lesson112Sections: LessonSection[] = manuscript
  .split(/(?=^## \d+\.\s)/m)
  .map((markdown, number) => {
    const heading = /^## (\d+)\.\s+(.+)/m.exec(markdown);
    return { id: 'lesson112-section-' + number, number,
      title: heading ? heading[2] : 'Start here · Process identity orientation', markdown };
  });
