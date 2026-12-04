import { describe, it, expect } from 'vitest';
import bp from './data/cluster11Blueprint.json';
import { lesson112Sections, lesson112Manuscript } from './lesson112Sections';
import evidence from '../evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md?raw';
import c from '../labs/1.1.2/identity.c?raw';

describe('Cluster 1.1 / Part 1.1.2 scope and evidence integrity',()=>{
 it('provides a full source-linked continuous 23-section manuscript',()=>{
   expect(lesson112Sections).toHaveLength(24);
   expect(lesson112Sections[1].title).toContain('Why a PID');
   expect(lesson112Sections[23].title).toContain('Synthesis');
   for(const term of ['PID','PPID','TID','TGID','PGID','SID','fork()','clone3()','execve()','copy-on-write','reparenting','pidfd','/proc','JVM','PetClinic','Senior/Staff']){
     expect(lesson112Manuscript.toLowerCase()).toContain(term.toLowerCase());
   }
 });
 it('preserves Part 1.1.2 while tracking new authored parts',()=>{
   expect(bp.parts.filter(p=>p.status==='available').map(p=>p.id)).toEqual(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5','1.1.6','1.1.7','1.1.8']);
   expect(bp.parts.slice(8).every(p=>p.status==='planned')).toBe(true);
 });
 it('keeps actual C results separate from PetClinic runtime claims',()=>{
   for(const term of ['fork-parent private_value=42','fork-child private_value=99','thread-task-count=4','grandchild-after','OpenJDK','not built or launched'])expect(evidence).toContain(term);
   expect(c).toContain('PR_SET_CHILD_SUBREAPER');
   expect(c).toContain('SYS_gettid');
 });
});
