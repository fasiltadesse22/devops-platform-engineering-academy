import {describe,it,expect} from 'vitest';
import {lesson118Manuscript,lesson118Sections} from './lesson118Sections';
import blueprint from './data/cluster11Blueprint.json';
import provenance from '../docs/governance/LESSON_PROVENANCE.json';
import evidence from '../evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md?raw';
import runner from '../labs/1.1.8/run-local.sh?raw';
import lab from '../labs/1.1.8/fd_lab.py?raw';
import verification from '../labs/1.1.8/test_fd_lab.py?raw';

describe('Part 1.1.8 file descriptor mechanisms and evidence contract',()=>{
 it('preserves all 29 numbered sections in the complete manuscript',()=>{
  expect(lesson118Sections).toHaveLength(30);
  expect(lesson118Sections[1].title).toContain('restart leaves a socket');
  expect(lesson118Sections[29].title).toContain('handoff to 1.1.9');
  for(const term of ['open-file description','FD_CLOEXEC','O_CLOEXEC','dup2','dup3',
    'fork','execve','lsof','fdinfo','pipe','socket','select','poll','PetClinic','CLOEXEC',
    'reference','/proc','inode','Part 1.1.9','limits']){
   expect(lesson118Manuscript.toLowerCase(),term).toContain(term.toLowerCase());
  }
 });
 it('tracks eight authored and sixteen planned parts in one registry authority',()=>{
  expect(blueprint.parts.filter(x=>x.status==='available').map(x=>x.id)).toEqual(
   ['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5','1.1.6','1.1.7','1.1.8']);
  expect(blueprint.parts.slice(8).every(x=>x.status==='planned')).toBe(true);
  const part=provenance.lessons.find(x=>x.partId==='1.1.8');
  expect(part?.prerequisites).toEqual(['1.1.2']);
  expect(part?.petclinic.changed).toBe(false);
  expect(part?.petclinic.runtimeVerified).toBe(false);
 });
 it('keeps experiments bounded and PetClinic/source boundaries explicit',()=>{
  for(const word of ['os.dup','os.fork','os.pipe','os.open','socket.socket',
    '/proc/self/fd','fdinfo','--probe-fd','os.set_inheritable','os.waitpid',
    'TemporaryDirectory','127.0.0.1','lsof']){
   expect(lab,word).toContain(word);
  }
  expect(runner).toContain('unittest discover');
  expect(runner).toContain('Linux');
  expect(verification).toContain('test_dup_shared_description');
  expect(verification).toContain('test_cloexec');
  for(const banned of ['sudo ','pkill ','killall ','docker compose down','ulimit -n']){
   expect(lab.toLowerCase()).not.toContain(banned);
  }
  expect(evidence).toContain('NOT EXECUTED');
  expect(evidence).toContain('Strategy C');
  expect(evidence).toContain('DEFERRED to Part 1.1.9');
 });
});
