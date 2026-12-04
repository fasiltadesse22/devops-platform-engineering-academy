import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_8_FD_OWNERSHIP_V1.md?raw';
import type {LessonSection} from './lesson111Sections';

export const lesson118Manuscript=manuscript;
export const lesson118Sections:LessonSection[]=manuscript.split(/(?=^## \d+\.\s)/m).map((markdown,number)=>{
 const found=/^## (\d+)\.\s+(.+)/m.exec(markdown);
 return {id:'lesson118-section-'+number,number,title:found?found[2]:'Start here · descriptor ownership and evidence',markdown};
});
