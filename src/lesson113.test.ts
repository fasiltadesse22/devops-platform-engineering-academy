import {describe,it,expect} from 'vitest';
import blueprint from './data/cluster11Blueprint.json';
import {lesson113Sections,lesson113Manuscript} from './lesson113Sections';
import evidence from '../evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md?raw';
import source from '../labs/1.1.3/task_states.c?raw';
import runner from '../labs/1.1.3/run-local.sh?raw';

describe('Part 1.1.3 complete scope and classified observations',()=>{
 it('has an unabridged 27-section technical manuscript and source links',()=>{
  expect(lesson113Sections).toHaveLength(28);
  expect(lesson113Sections[1].title).toContain('deceptively healthy gateway');
  expect(lesson113Sections[27].title).toContain('handoff');
  for(const x of ['runnable','uninterruptible','R, S, D','context switch','voluntary','involuntary','CLOCK_MONOTONIC','CLOCK_THREAD_CPUTIME_ID','schedstat','wchan','load average','pressure','PetClinic','Senior/Staff','Part 1.1.4']){
   expect(lesson113Manuscript.toLowerCase()).toContain(x.toLowerCase());
  }
 });
 it('preserves first three authored parts alongside Part 1.1.4, with later parts planned',()=>{
  expect(blueprint.parts.filter(p=>p.status==='available').map(p=>p.id)).toEqual(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5']);
  expect(blueprint.parts.slice(5).every(p=>p.status==='planned')).toBe(true);
 });
 it('keeps real lab evidence distinct from illustrative PetClinic diagrams',()=>{
  expect(evidence).toContain('cpu-bound pid=459');
  expect(evidence).toContain('timer-sleep pid=461');
  expect(evidence).toContain('pipe-wait pid=464');
  expect(evidence).toContain('contended-A');
  expect(evidence).toContain('task 471: R (running)');
  expect(evidence).toContain('response-wait pid=499');
  expect(evidence).toContain('No build, gateway launch');
  expect(source).toContain('CLOCK_THREAD_CPUTIME_ID');
  expect(source).toContain('sched_setaffinity');
  expect(runner).toContain('mktemp -d');
 });
});
