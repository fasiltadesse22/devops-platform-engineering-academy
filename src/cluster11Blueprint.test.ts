import { describe, expect, it } from 'vitest';
import blueprint from './data/cluster11Blueprint.json';
import roadmap from './data/roadmap.json';

describe('Cluster 1.1 blueprint coverage', () => {
  it('maps to authoritative roadmap identity and PetClinic baseline', () => {
    expect(blueprint.cluster).toBe('1.1');
    expect(roadmap.phases[0].clusters[0].id).toBe(blueprint.cluster);
    expect(blueprint.petclinicBaseline).toBe(roadmap.baseline);
  });
  it('has complete chapter/part identity and one-to-one chapter ownership', () => {
    expect(blueprint.chapters).toHaveLength(7);
    expect(blueprint.parts).toHaveLength(24);
    expect(new Set(blueprint.parts.map(p=>p.id)).size).toBe(24);
    const chapterPartIds=blueprint.chapters.flatMap(ch=>ch.parts);
    expect(chapterPartIds).toHaveLength(24);
    expect(new Set(chapterPartIds).size).toBe(24);
    blueprint.parts.forEach(p=>expect(blueprint.chapters.find(c=>c.id===p.chapter)?.parts).toContain(p.id));
  });
  it('uses only earlier, resolvable prerequisites and keeps lessons planned', () => {
    const indices=new Map(blueprint.parts.map((p,i)=>[p.id,i]));
    blueprint.parts.forEach((p,i)=>{
      expect(p.status).toBe(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5','1.1.6','1.1.7','1.1.8'].includes(p.id)?'available':'planned');
      p.prerequisites.forEach(dep=>{expect(indices.has(dep)).toBe(true); expect(indices.get(dep)!).toBeLessThan(i);});
      for(const key of ['mechanisms','plannedExperiment','failureTest','evidence','boundary','mastery'] as const)expect(p[key].length).toBeGreaterThan(55);
    });
  });
  it('includes roadmap mechanisms, not just process terminology', () => {
    const scope=blueprint.parts.map(p=>p.mechanisms).join(' ').toLowerCase();
    for(const term of ['pid 1','systemd','procfs','descriptor','rlimit_nofile','memory','cgroup','uid','namespace','strace','perf','journal'])expect(scope).toContain(term);
  });
});
