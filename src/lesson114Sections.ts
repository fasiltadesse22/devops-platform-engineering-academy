import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_4_SIGNALS_TERMINATION_V1.md?raw';
import type { LessonSection } from './lesson111Sections';
export const lesson114Manuscript = manuscript;
export const lesson114Sections: LessonSection[] = manuscript
 .split(/(?=^## \d+\.\s)/m)
 .map((markdown,number)=>{
   const match=/^## (\d+)\.\s+(.+)/m.exec(markdown);
   return {id:'lesson114-section-'+number,number,title:match?match[2]:'Start here · Signals and exit outcomes',markdown};
 });
