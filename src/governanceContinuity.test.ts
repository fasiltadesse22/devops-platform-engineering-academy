import {describe,it,expect} from 'vitest';
import provenance from '../docs/governance/LESSON_PROVENANCE.json';
import blueprint from './data/cluster11Blueprint.json';
import {lessons} from './lessonRegistry';

const tracked=new Set(Object.keys(import.meta.glob(['../docs/**/*','../labs/**/*','../evidence/**/*'],{query:'?raw',import:'default'})).map(x=>x.replace(/^\.\.\//,'')));
describe('long-term continuity governance',()=>{
 it('uses the canonical React registry rather than duplicating authored status',()=>{
  expect(provenance.schemaVersion).toBe(1);
  expect(provenance.lessons.map(x=>x.partId)).toEqual(lessons.map(x=>x.partId));
  expect(new Set(provenance.lessons.map(x=>x.partId)).size).toBe(provenance.lessons.length);
  for(const item of provenance.lessons){
   const live=lessons.find(x=>x.partId===item.partId)!;
   expect(item.manuscriptPath).toBe(live.manuscriptPath);
   expect(item.evidencePath).toBe(live.evidencePath);
   expect(item.chapter).toBe(live.chapter);
   expect(item.learnerMastery).toBe('unassessed');
   expect(item.authoredAtCheckpoint).toBe(true);
   expect(blueprint.parts.find(x=>x.id===item.partId)?.status).toBe('available');
  }
 });
 it('validates provenance paths, prerequisite graph and evidence boundaries',()=>{
  expect(tracked.has(provenance.blueprint)).toBe(true);
  const byId=new Map(provenance.lessons.map(x=>[x.partId,x]));
  const seen=new Set<string>();
  const active=new Set<string>();
  const visit=(id:string)=>{
   expect(active.has(id),'cycle at '+id).toBe(false);
   if(seen.has(id)) return;
   const x=byId.get(id);
   expect(x).toBeDefined();
   active.add(id);
   for(const p of x!.prerequisites) visit(p);
   active.delete(id);seen.add(id);
  };
  for(const x of provenance.lessons){
   expect(/^\d+\.\d+\.\d+$/.test(x.partId)).toBe(true);
   for(const path of [x.manuscriptPath,x.labPath,x.evidencePath]){
    expect(tracked.has(path),x.partId+': '+path).toBe(true);
   }
   expect(x.petclinic.changed).toBe(false);
   expect(x.petclinic.runtimeVerified).toBe(false);
   expect(x.petclinic.evidence).toBe('source-inspected');
   expect(x.experiment.classification).toBe(x.partId==='1.1.6'?'blocked':'runtime-verified');
   visit(x.partId);
  }
 });
});
