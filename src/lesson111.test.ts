import { describe, expect, it } from 'vitest';
import manuscript from '../docs/lessons/cluster-1-1/PART_1_1_1_LINUX_EXECUTION_V1.md?raw';
import evidence from '../evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md?raw';
import blueprint from './data/cluster11Blueprint.json';
describe('Part 1.1.1 complete lesson provenance',()=>{
  it('preserves Part 1.1.1 availability as Parts 1.1.2–1.1.5 are added',()=>{
    expect(blueprint.parts[0].status).toBe('available');
    expect(blueprint.parts[1].status).toBe('available');
    expect(blueprint.parts[2].status).toBe('available');
    expect(blueprint.parts[3].status).toBe('available');
    expect(blueprint.parts[4].status).toBe('available');
    expect(blueprint.parts.slice(6).every(p=>p.status==='planned')).toBe(true);
  });
  it('renders all authored sections and mandated mechanisms',()=>{
    expect(manuscript.split(/(?=^## \d+\.\s)/m)).toHaveLength(19);
    for(const term of ['user mode','kernel','execve','ELF','PT_INTERP','fork','clone','argv','environment','descriptor','permission','JVM','Spring','PetClinic','EACCES','ENOENT','ENOEXEC','strace','/proc','mastery']){
      expect(manuscript.toLowerCase()).toContain(term.toLowerCase());
    }
  });
  it('separates real C lab output from blocked PetClinic/strace',()=>{
    expect(evidence).toContain('target: pid=473');
    expect(evidence).toContain('errno=13');
    expect(evidence).toContain('errno=2');
    expect(evidence).toContain('errno=8');
    expect(evidence.toLowerCase()).toContain('unverified');
    expect(manuscript).toContain('PetClinic');
  });
});
