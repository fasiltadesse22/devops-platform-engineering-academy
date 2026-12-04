import {describe,it,expect} from 'vitest';
import blueprint from './data/cluster11Blueprint.json';
import {lesson115Manuscript,lesson115Sections} from './lesson115Sections';
import evidence from '../evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md?raw';
import c from '../labs/1.1.5/lifecycle_lab.c?raw';
import runner from '../labs/1.1.5/run-local.sh?raw';
import ns from '../labs/1.1.5/namespace-probe.sh?raw';

describe('Part 1.1.5 process lifecycle and evidence integrity',()=>{
 it('preserves all 34 numbered sections in an unabridged manuscript',()=>{
  expect(lesson115Sections).toHaveLength(35);
  expect(lesson115Sections[1].title).toContain('apparently healthy service');
  expect(lesson115Sections[34].title).toContain('Worked answer guide');
  for(const x of ['waitpid','waitid','WNOWAIT','WNOHANG','ECHILD','EINTR','SIGCHLD','SA_NOCLDWAIT','SA_NOCLDSTOP','PR_SET_CHILD_SUBREAPER','subreaper','reparenting','zombie','orphan','PID 1','namespace','SIGKILL','PetClinic','Senior/Staff','Part 1.1.6']){
   expect(lesson115Manuscript.toLowerCase()).toContain(x.toLowerCase());
  }
 });
 it('preserves Part 1.1.5 while tracking newer authored parts',()=>{
  expect(blueprint.parts.filter(x=>x.status==='available').map(x=>x.id)).toEqual(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5','1.1.6','1.1.7','1.1.8']);
  expect(blueprint.parts.slice(8).every(x=>x.status==='planned')).toBe(true);
 });
 it('ties every laboratory scenario to actual CI evidence and explicitly blocked namespace',()=>{
  for(const x of ['A-waitpid child=2829','B-kill-zombie attempted=0','adopted_PPId=2834','D-subreaper','delivered_notifications=2','si_status=33','G-BLOCKED','Operation not permitted','parent_native_threads=4','H-postcleanup parent_native_threads=1','source-inspected only']){
   expect(evidence.toLowerCase()).toContain(x.toLowerCase());
  }
  expect(c).toContain('PR_SET_CHILD_SUBREAPER');
  expect(c).toContain('WEXITSTATUS');
  expect(c).toContain('WNOWAIT');
  expect(c).toContain('pthread_create');
  expect(runner).toContain('mktemp -d');
  expect(ns).toContain('G-BLOCKED');
 });
});
