import { describe, it, expect } from 'vitest';
import { roadmap, allClusters } from './roadmap';
describe('Roadmap coverage and model', () => {
  it('has complete unique cluster identities', () => { expect(new Set(allClusters.map(c=>c.id)).size).toBe(allClusters.length); expect(allClusters.length).toBe(35); });
  it('has nonempty scope for each cluster', () => { allClusters.forEach(c=> { expect(c.mechanisms.length).toBeGreaterThan(60); expect(c.project.length).toBeGreaterThan(30); expect(c.evidence.length).toBeGreaterThan(30); }); });
  it('has resolvable dependency graph', () => { const ids=new Set(allClusters.map(c=>c.id)); roadmap.edges.forEach(([a,b])=> {expect(ids.has(a)).toBe(true); expect(ids.has(b)).toBe(true);}); });
});
