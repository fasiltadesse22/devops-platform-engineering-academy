import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_3_TASK_STATES_CPU_LATENCY_V1.md?raw';
import type { LessonSection } from './lesson111Sections';
export const lesson113Manuscript = manuscript;
export const lesson113Sections: LessonSection[] = manuscript
  .split(/(?=^## \d+\.\s)/m)
  .map((markdown,number)=>{
    const heading=/^## (\d+)\.\s+(.+)/m.exec(markdown);
    return {id:'lesson113-section-'+number,number,
      title:heading?heading[2]:'Start here · CPU time versus latency',markdown};
  });
