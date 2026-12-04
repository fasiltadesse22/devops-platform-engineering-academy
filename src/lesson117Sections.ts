import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_7_READINESS_SHUTDOWN_V1.md?raw';
import type {LessonSection} from './lesson111Sections';
export const lesson117Manuscript=manuscript;
export const lesson117Sections:LessonSection[]=manuscript.split(/(?=^## \d+\.\s)/m).map((markdown,number)=>{
 const found=/^## (\d+)\.\s+(.+)/m.exec(markdown);
 return {id:'lesson117-section-'+number,number,title:found?found[2]:'Start here · readiness and graceful drain',markdown};
});
