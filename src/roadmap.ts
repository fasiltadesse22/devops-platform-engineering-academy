import raw from './data/roadmap.json';
export type Cluster = { id: string; phase: number; title: string; mechanisms: string; project: string; failures: string; evidence: string; boundary: string };
export type Phase = { id: number; title: string; outcome: string; clusters: Cluster[] };
export type Roadmap = { version: string; baseline: string; phases: Phase[]; edges: string[][] };
export const roadmap: Roadmap = raw as Roadmap;
export const allClusters = roadmap.phases.flatMap(p => p.clusters);
export function getCluster(id: string): Cluster | undefined { return allClusters.find(c => c.id === id); }
export function getPhase(id: number): Phase | undefined { return roadmap.phases.find(p => p.id === id); }
