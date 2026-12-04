import {describe,it,expect} from 'vitest';
import blueprint from './data/cluster11Blueprint.json';
import {authoredCount,getLesson,getLessonBySection,lessons} from './lessonRegistry';
import {resolveSourceHref,resolveSourcePath} from './sourceLinks';
import {lesson111Sections} from './lesson111Sections';
import {lesson112Sections} from './lesson112Sections';
import {lesson113Sections} from './lesson113Sections';
import {lesson114Sections} from './lesson114Sections';
import {lesson115Sections} from './lesson115Sections';
import {lesson116Sections} from './lesson116Sections';
import {lesson117Sections} from './lesson117Sections';
import {lesson118Sections} from './lesson118Sections';
import m1 from '../docs/lessons/cluster-1-1/PART_1_1_1_LINUX_EXECUTION_V1.md?raw';
import m2 from '../docs/lessons/cluster-1-1/PART_1_1_2_PROCESS_IDENTITY_V1.md?raw';
import m3 from '../docs/lessons/cluster-1-1/PART_1_1_3_TASK_STATES_CPU_LATENCY_V1.md?raw';
import m4 from '../docs/lessons/cluster-1-1/PART_1_1_4_SIGNALS_TERMINATION_V1.md?raw';
import m5 from '../docs/lessons/cluster-1-1/PART_1_1_5_PID1_ZOMBIES_ORPHANS_V1.md?raw';
import m6 from '../docs/lessons/cluster-1-1/PART_1_1_6_SYSTEMD_SUPERVISION_V1.md?raw';
import m7 from '../docs/lessons/cluster-1-1/PART_1_1_7_READINESS_SHUTDOWN_V1.md?raw';
import m8 from '../docs/lessons/cluster-1-1/PART_1_1_8_FD_OWNERSHIP_V1.md?raw';
const actual=[lesson111Sections,lesson112Sections,lesson113Sections,lesson114Sections,lesson115Sections,lesson116Sections,lesson117Sections,lesson118Sections];
const manuscripts=[m1,m2,m3,m4,m5,m6,m7,m8];
const files=new Set(Object.keys(import.meta.glob(['../docs/**/*','../labs/**/*','../evidence/**/*'],{query:'?raw',import:'default'})).map(x=>x.replace(/^\.\.\//,'')));

describe('Academy stabilization invariants',()=>{
 it('registry mirrors every authored canonical section list',()=>{
  expect(authoredCount).toBe(8);
  expect(new Set(lessons.map(x=>x.partId)).size).toBe(8);
  lessons.forEach((lesson,i)=>{
   expect(lesson.sections).toEqual(actual[i].map(x=>({id:x.id,number:x.number,title:x.title})));
   expect(new Set(lesson.sections.map(x=>x.id)).size).toBe(lesson.sections.length);
   expect(getLesson(lesson.partId)).toBe(lesson);
   expect(getLessonBySection(lesson.sections[4].id)).toBe(lesson);
   expect(files.has(lesson.manuscriptPath)).toBe(true);
   expect(files.has(lesson.evidencePath)).toBe(true);
  });
 });
 it('keeps 1.1.9 onwards planned',()=>{
  expect(blueprint.parts).toHaveLength(24);
  expect(blueprint.parts.filter(x=>x.status==='available').map(x=>x.id)).toEqual(lessons.map(x=>x.partId));
  expect(blueprint.parts.slice(8).every(x=>x.status==='planned')).toBe(true);
 });
 it('resolves every relative manuscript link to a real tracked file',()=>{
  let verified=0;
  lessons.forEach((lesson,i)=>{
   const links=[...manuscripts[i].matchAll(/\]\(([^)\s]+)(?:\s+["'][^)]*)?\)/g)].map(x=>x[1]);
   links.filter(x=>!x.startsWith('#')&&!/^[a-z][a-z\d+.-]*:/i.test(x)&&!x.startsWith('/')).forEach(link=>{
     const target=resolveSourcePath(lesson.manuscriptPath,link);
     expect(target).not.toBeNull();
     expect(files.has(target!),lesson.partId+': '+link+' => '+target).toBe(true);
     expect(resolveSourceHref(link,lesson.manuscriptPath)).toContain('/blob/main/'+target);
     verified++;
   });
  });
  expect(verified).toBeGreaterThan(20);
 });
 it('blocks unsafe URL schemes and path traversal',()=>{
  expect(resolveSourceHref('javascript:alert(1)','docs/lesson.md')).toBeUndefined();
  expect(resolveSourceHref('../file.md','docs/lesson.md')).toBe('https://github.com/fasiltadesse22/devops-platform-engineering-academy/blob/main/file.md');
  expect(resolveSourcePath('docs/lesson.md','../../escape.md')).toBeNull();
  expect(resolveSourceHref('https://man7.org/linux/','docs/a.md')).toBe('https://man7.org/linux/');
 });
});
