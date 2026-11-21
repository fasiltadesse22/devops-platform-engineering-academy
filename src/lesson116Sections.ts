import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_6_SYSTEMD_SUPERVISION_V1.md?raw';
import type {LessonSection} from './lesson111Sections';

export const lesson116Manuscript=manuscript;
export const lesson116Sections:LessonSection[]=manuscript.split(/(?=^## \d+\.\s)/m).map((markdown,number)=>{
 const found=/^## (\d+)\.\s+(.+)/m.exec(markdown);
 return {id:'lesson116-section-'+number,number,title:found?found[2]:'Start here · systemd supervision and evidence',markdown};
});
