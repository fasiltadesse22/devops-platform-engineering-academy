import {describe,it,expect} from 'vitest';
import blueprint from './data/cluster11Blueprint.json';
import {lesson114Sections,lesson114Manuscript} from './lesson114Sections';
import evidence from '../evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md?raw';
import c from '../labs/1.1.4/signal_lab.c?raw';
import pty from '../labs/1.1.4/pty_sigint.py?raw';
import runner from '../labs/1.1.4/run-local.sh?raw';

describe('Part 1.1.4 signal lifecycle and provenance',()=>{
 it('preserves the complete 29-section manuscript with causal signal and exit concepts',()=>{
  expect(lesson114Sections).toHaveLength(30);
  expect(lesson114Sections[1].title).toContain('termination request is not an exit');
  expect(lesson114Sections[29].title).toContain('handoff');
  for(const term of ['SIGTERM','SIGINT','SIGKILL','SIGSTOP','SIGCONT','SIGHUP','SIGCHLD','SIGPIPE','sigaction','pthread_sigmask','sigwait','EINTR','SA_RESTART','async-signal-safety','WIFEXITED','WIFSIGNALED','WTERMSIG','WIFSTOPPED','pidfd','PetClinic','Spring Boot 4.0.1','Senior/Staff','Part 1.1.5']){
   expect(lesson114Manuscript.toLowerCase()).toContain(term.toLowerCase());
  }
 });
 it('preserves Part 1.1.4 while tracking new authored parts',()=>{
  expect(blueprint.parts.filter(x=>x.status==='available').map(x=>x.id)).toEqual(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5','1.1.6','1.1.7','1.1.8']);
  expect(blueprint.parts.slice(8).every(x=>x.status==='planned')).toBe(true);
 });
 it('links actual bounded signal experiments without claiming PetClinic runtime',()=>{
  for(const term of ['handler_noticed=15','SIGUSR1_pending=1','read_return=-1 errno=4','exit-seven','pty-ctrl-c child=629','exec-wrapper-after same_pid=636','no real gateway in-flight'])expect(evidence.toLowerCase()).toContain(term.toLowerCase());
  expect(c).toContain('sigaction(SIGTERM');
  expect(c).toContain('pthread_kill');
  expect(c).toContain('WIFSIGNALED');
  expect(pty).toContain('pty.fork()');
  expect(runner).toContain('mktemp -d');
 });
});
