import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_5_PID1_ZOMBIES_ORPHANS_V1.md?raw';
import type { LessonSection } from './lesson111Sections';

export const lesson115Manuscript=manuscript;
export const lesson115Sections:LessonSection[]=manuscript
 .split(/(?=^## \d+\.\s)/m)
 .map((markdown,number)=>{
   const found=/^## (\d+)\.\s+(.+)/m.exec(markdown);
   return {id:'lesson115-section-'+number,number,title:found?found[2]:'Start here · Child-lifecycle ownership',markdown};
 });
