import { useCallback, useEffect, useMemo, useState } from 'react';
import StudyMarkdown from './components/StudyMarkdown';
import { Activity, ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, ClipboardList, Compass, ExternalLink, FileText, Layers, Menu, Moon, Network, Search, Server, ShieldCheck, Sun, X } from 'lucide-react';
import { allClusters, getCluster, getPhase, roadmap, type Cluster } from './roadmap';
import Cluster11Blueprint from './components/Cluster11Blueprint';
import Lesson111 from './components/Lesson111';
import Lesson112 from './components/Lesson112';
import Lesson113 from './components/Lesson113';
import Lesson114 from './components/Lesson114';
import Lesson115 from './components/Lesson115';
import AcademyTreeNav from './components/AcademyTreeNav';
import masterRoadmap from '../docs/roadmap/MASTER_ROADMAP_V1.md?raw';
import traceability from '../docs/roadmap/COVERAGE_TRACEABILITY_MATRIX_V1.md?raw';
import evolution from '../docs/roadmap/PROJECT_EVOLUTION_MAP_V1.md?raw';
import contract from '../docs/contracts/DUAL_REPOSITORY_EXECUTION_CONTRACT_V1.md?raw';
import audit from '../docs/audits/PETCLINIC_BASELINE_AUDIT_V1.md?raw';
import progress from '../docs/progress/PROGRESS_LEDGER.md?raw';

type View = 'home' | 'roadmap' | 'clusters' | 'blueprint' | 'lesson111' | 'lesson112' | 'lesson113' | 'lesson114' | 'lesson115' | 'dependency' | 'evolution' | 'coverage' | 'audit' | 'contract' | 'progress';
type Status = 'planned' | 'source-inspected' | 'verified';
const titles: Record<View, string> = {
  home: 'Learning command center',
  roadmap: 'Complete master roadmap',
  clusters: 'Cluster explorer',
  blueprint: 'Cluster 1.1 blueprint',
  lesson111: 'Part 1.1.1 lesson',
  lesson112: 'Part 1.1.2 lesson',
  lesson113: 'Part 1.1.3 lesson',
  lesson114: 'Part 1.1.4 lesson',
  lesson115: 'Part 1.1.5 lesson',
  dependency: 'Dependency explorer',
  evolution: 'PetClinic evolution',
  coverage: 'Curriculum coverage',
  audit: 'Source-grounded PetClinic audit',
  contract: 'Dual-repository contract',
  progress: 'Progress and evidence'
};
const documents: Partial<Record<View, string>> = { roadmap: masterRoadmap, evolution, coverage: traceability, audit, contract, progress };

function IconFor({ view }: { view: View }) {
  const map = {home: Compass, roadmap: BookOpenText, clusters: Layers, blueprint: BookOpenText, lesson111: BookOpenText, lesson112: BookOpenText, lesson113: BookOpenText, lesson114: BookOpenText, lesson115: BookOpenText, dependency: Network, evolution: Server, coverage: CheckCircle2, audit: Search, contract: ShieldCheck, progress: ClipboardList};
  const Component = map[view];
  return <Component size={18} strokeWidth={1.9} />;
}
function StatusPill({status}:{status:Status}){
  return <span className={'status status-'+status}><span className="status-dot" />{status.replace('-', ' ')}</span>;
}
function DocumentViewer({ content }: {content:string}) {
  return <StudyMarkdown content={content} className="study-reference-prose"/>;
}
function Topology() {
  return <div className="topology" aria-label="Simplified PetClinic service dependency diagram">
    <div className="topology-tier"><span className="topo-node frontend">Browser / Vue UI</span></div>
    <div className="topo-connector">↓ HTTP(S)</div>
    <div className="topology-tier"><span className="topo-node gateway">API Gateway · WebFlux</span></div>
    <div className="topo-connector">↓ Gateway routes + service discovery</div>
    <div className="topology-tier services"><span className="topo-node">Customers</span><span className="topo-node">Vets</span><span className="topo-node">Visits</span><span className="topo-node optional">GenAI · optional</span></div>
    <div className="topology-tier support"><span className="topo-node support-node">Config Server</span><span className="topo-node support-node">Eureka</span><span className="topo-node support-node">Telemetry</span></div>
    <p className="diagram-note">Conceptual source-inspected architecture, not a verified runtime deployment. The gateway also composes Customers and Visits responses.</p>
  </div>;
}
function ClusterDetail({cluster, onSelect}:{cluster:Cluster;onSelect:(id:string)=>void}){
  const index=allClusters.findIndex(c=>c.id===cluster.id);
  const previous=allClusters[index-1],next=allClusters[index+1];
  const [openExperiment,setOpenExperiment]=useState(false);
  const [prediction,setPrediction]=useState('');
  return <article className="cluster-detail">
    <div className="eyebrow">Phase {cluster.phase} / Cluster {cluster.id} · Curriculum specification</div>
    <div className="cluster-title-row"><h2>{cluster.title}</h2><StatusPill status="planned"/></div>
    <p className="lead">What must an infrastructure engineer understand and prove before treating this capability as production ready?</p>
    <div className="detail-grid">
      <section className="detail-panel"><div className="detail-label"><Layers size={17}/> Underlying mechanisms</div><p>{cluster.mechanisms}.</p></section>
      <section className="detail-panel"><div className="detail-label"><Server size={17}/> PetClinic project evolution</div><p>{cluster.project}.</p></section>
      <section className="detail-panel"><div className="detail-label"><Activity size={17}/> Failure modes and trade-offs</div><p>{cluster.failures}.</p></section>
      <section className="detail-panel"><div className="detail-label"><CheckCircle2 size={17}/> Evidence and diagnosis</div><p>{cluster.evidence}. Record predicted outcomes separately from real observations.</p></section>
    </div>
    <section className="boundary"><strong>Course boundary and prerequisite discipline</strong><p>{cluster.boundary}. Evaluate reliability, security, cost, throughput, reversibility, blast radius and operational ownership before selecting a design.</p></section>
    <section className="experiment-box">
      <button className="toggle" onClick={()=>setOpenExperiment(!openExperiment)} aria-expanded={openExperiment}><CircleHelp size={19}/><span>Prediction-first study exercise</span>{openExperiment?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>
      {openExperiment&&<div className="experiment-body"><p><strong>Scenario:</strong> {cluster.failures.split(';')[0]}. Predict the observable effect, where evidence would appear, and how you would disambiguate a competing hypothesis. This is a planning exercise—not a recorded experiment.</p><label htmlFor="prediction">Your prediction (kept only in this browser session)</label><textarea id="prediction" rows={4} value={prediction} onChange={event=>setPrediction(event.target.value)} placeholder="State the expected symptoms, observable signal, alternative explanation and rollback..." /><p className="small muted">Use the future lesson's verified data to evaluate your prediction. This V0.1 foundation does not yet contain executed lesson evidence.</p></div>}
    </section>
    <div className="cluster-controls"><button disabled={!previous} onClick={()=>previous&&onSelect(previous.id)}><ArrowLeft size={16}/> Previous cluster</button><button disabled={!next} onClick={()=>next&&onSelect(next.id)}>Next cluster <ArrowRight size={16}/></button></div>
  </article>;
}
function DependencyView({selectCluster}:{selectCluster:(id:string)=>void}){
  const [focus,setFocus]=useState('4.1');
  const cluster=getCluster(focus);
  const incoming=roadmap.edges.filter(e=>e[1]===focus).map(e=>e[0]);
  const outgoing=roadmap.edges.filter(e=>e[0]===focus).map(e=>e[1]);
  const choose=(id:string)=>{setFocus(id)};
  return <div className="dependency-layout">
    <div className="callout"><strong>Read this graph as teaching dependencies—not runtime service calls.</strong><p>Each edge identifies a concept that should be understood before a dependent engineering topic. The graph is intentionally a selected prerequisite backbone, not an exhaustive DAG.</p></div>
    <label className="field-label" htmlFor="focus">Focus concept cluster</label>
    <select id="focus" value={focus} onChange={event=>choose(event.target.value)}>{allClusters.map(c=><option key={c.id} value={c.id}>{c.id} — {c.title}</option>)}</select>
    <div className="dependency-flow">
      <div><div className="dep-caption">Needs first</div>{incoming.length?incoming.map(id=><button className="dep-node" key={id} onClick={()=>choose(id)}><strong>{id}</strong> {getCluster(id)?.title}</button>):<div className="dep-empty">No explicit incoming edge in this backbone</div>}</div>
      <div className="dep-center"><div>→</div><span className="dep-node focus"><strong>{focus}</strong> {cluster?.title}</span><div>→</div></div>
      <div><div className="dep-caption">Unlocks next</div>{outgoing.length?outgoing.map(id=><button className="dep-node" key={id} onClick={()=>choose(id)}><strong>{id}</strong> {getCluster(id)?.title}</button>):<div className="dep-empty">No explicit outgoing edge in this backbone</div>}</div>
    </div>
    <button className="secondary-button" onClick={()=>selectCluster(focus)}>Open cluster specification <ArrowRight size={16}/></button>
  </div>;
}
function App() {
  const [view,setView]=useState<View>('home');
  const [query,setQuery]=useState('');
  const [activePhase,setActivePhase]=useState(1);
  const [selectedId,setSelectedId]=useState('1.1');
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [blueprintPart,setBlueprintPart]=useState('1.1.1');
  const [focusBlueprintPart,setFocusBlueprintPart]=useState(false);
  const [sectionRequest,setSectionRequest]=useState<{id:string;nonce:number}>({id:'lesson111-section-0',nonce:0});
  const [activeSection,setActiveSection]=useState('lesson111-section-0');
  const [theme,setTheme]=useState<'dark'|'light'>(()=>{
    const stored=window.localStorage.getItem('academy-color-theme');
    return stored==='dark'||stored==='light'?stored:(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');
  });
  useEffect(()=>{
    document.documentElement.setAttribute('data-theme',theme);
    document.documentElement.style.colorScheme=theme;
    window.localStorage.setItem('academy-color-theme',theme);
  },[theme]);
  const onVisibleSection=useCallback((id:string)=>setActiveSection(id),[]);

  const matches=useMemo(()=>allClusters.filter(c=>[c.id,c.title,c.mechanisms,c.project,c.failures,c.evidence].join(' ').toLowerCase().includes(query.trim().toLowerCase())),[query]);
  const active=getPhase(activePhase);
  const selected=getCluster(selectedId) ?? allClusters[0];
  const open=(next:View)=>{setView(next);setSidebarOpen(false);window.scrollTo({top:0,behavior:'instant'})};
  const selectCluster=(id:string)=>{setSelectedId(id);setActivePhase(Number(id.split('.')[0]));open('clusters')};
  const selectPhase=(id:number)=>{setActivePhase(id);setSelectedId(String(id)+'.1');open('clusters')};
  const selectBlueprintPart=(id:string)=>{
    setBlueprintPart(id);setFocusBlueprintPart(true);
    if(view==='blueprint'&&id===blueprintPart){
      document.getElementById('bp-part-'+id.replaceAll('.','-'))?.scrollIntoView({behavior:'smooth',block:'start'});
    }else open('blueprint');
  };
  const openBlueprintOverview=()=>{setFocusBlueprintPart(false);open('blueprint')};
  const openLessonSection=(id:string)=>{
    setSectionRequest(old=>({id,nonce:old.nonce+1}));
    setView(id.startsWith('lesson115-')?'lesson115':id.startsWith('lesson114-')?'lesson114':id.startsWith('lesson113-')?'lesson113':id.startsWith('lesson112-')?'lesson112':'lesson111');
    setSidebarOpen(false);
  };
  const nav:View[]=['home','roadmap','clusters'];
  const resources:View[]=['dependency','evolution','coverage','audit','contract','progress'];
  return <div className="app">
    <aside className={'sidebar '+(sidebarOpen?'sidebar-open':'')}>
      <div className="brand"><div className="brand-logo"><Network size={24}/></div><div><strong>Engineering Academy</strong><span>DevOps · Cloud · Platform</span></div><button className="mobile-close" onClick={()=>setSidebarOpen(false)} aria-label="Close navigation"><X size={19}/></button></div>
      <div className="side-section-label">WORKSPACE</div>
      <nav aria-label="Main navigation">{nav.map(v=><button key={v} className={'nav-item '+(view===v?'active':'')} onClick={()=>open(v)}><IconFor view={v}/><span>{titles[v]}</span>{view===v&&<span className="nav-active-mark"/>}</button>)}</nav>
      <div className="sidebar-search-box"><Search size={16}/><input aria-label="Search clusters" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a cluster..." />{query&&<button aria-label="Clear search" onClick={()=>setQuery('')}><X size={15}/></button>}</div>
      {query&&<div className="sidebar-search-results">{matches.length?matches.slice(0,7).map(c=><button key={c.id} onClick={()=>{selectCluster(c.id);setQuery('')}}><strong>{c.id}</strong>{c.title}</button>):<span>No matching clusters.</span>}</div>}
      <div className="tree-scroll">
        <AcademyTreeNav currentView={view} currentBlueprintPart={blueprintPart} currentLessonSection={activeSection}
          onPhase={selectPhase} onCluster={selectCluster} onBlueprint={openBlueprintOverview}
          onBlueprintPart={selectBlueprintPart} onLesson={()=>open('lesson111')} onLesson112={()=>open('lesson112')} onLesson113={()=>open('lesson113')} onLesson114={()=>open('lesson114')} onLesson115={()=>open('lesson115')} onLessonSection={openLessonSection}/>
      </div>
      <details className="sidebar-resources"><summary>Reference documents <ChevronDown size={15}/></summary><nav aria-label="Reference documents">{resources.map(v=><button key={v} className={'nav-item '+(view===v?'active':'')} onClick={()=>open(v)}><IconFor view={v}/><span>{titles[v]}</span></button>)}</nav></details>
      <div className="sidebar-foot"><div className="footer-heading"><span className="alive"/> Curriculum V1.0</div><p>35 clusters · 1 blueprint · 5 authored lessons</p><a href="https://github.com/fasiltadesse22/devops-platform-engineering-academy" target="_blank" rel="noreferrer">GitHub academy <ExternalLink size={13}/></a></div>
    </aside>
    {sidebarOpen&&<button aria-label="Close navigation overlay" className="scrim" onClick={()=>setSidebarOpen(false)}/>}
    <main className="main">
      <header className="topbar"><button className="mobile-open" aria-label="Open menu" onClick={()=>setSidebarOpen(true)}><Menu size={22}/></button><span className="crumb">ACADEMY <span>/</span> {titles[view]}</span><div className="top-links"><button className="theme-switch" aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'} title={theme==='dark'?'Switch to light mode':'Switch to dark mode'} onClick={()=>setTheme(old=>old==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}<span>{theme==='dark'?'Light mode':'Dark mode'}</span></button><a href="https://github.com/fasiltadesse22/spring-petclinic-microservices" target="_blank" rel="noreferrer">PetClinic fork <ExternalLink size={13}/></a></div></header>
      <div className={"content "+((view==="lesson111"||view==="lesson112"||view==="lesson113"||view==="lesson114"||view==="lesson115")?"reader-content":"")}>
        {view==='home'&&<>
          <div className="hero"><span className="hero-label"><span className="alive"/> PRODUCTION ENGINEERING • INTERACTIVE ACADEMY V0.9</span><h1>Understand the mechanism.<br/><em>Engineer the system.</em></h1><p>From packets and processes to Kubernetes, EKS, GitOps, reliability and platform engineering. One grounded curriculum. One cumulative Spring PetClinic engineering project.</p><div className="hero-actions"><button className="primary-button" onClick={()=>open('roadmap')}>Read complete roadmap <ArrowRight size={18}/></button><button className="ghost-button" onClick={()=>selectCluster('1.1')}>Explore first cluster <ChevronRight size={18}/></button></div></div>
          <div className="stats"><div><strong>08</strong><span>Engineering phases</span></div><div><strong>35</strong><span>Concept clusters</span></div><div><strong>24/24</strong><span>Required domains mapped</span></div><div><strong>0</strong><span>Lessons completed</span></div></div>
          <div className="bp-home-invite"><div><span className="eyebrow">CLUSTER 1.1 · PARTS 1.1.1–1.1.5 AVAILABLE</span><h3>Linux execution and diagnostic primitives</h3><p>7 chapters · 24 scoped parts · five in-depth lessons and reproducible Linux experiments. Learner mastery is not automatically certified.</p></div><div className="v03-actions"><button onClick={()=>open('blueprint')}>Explore blueprint <ArrowRight size={17}/></button><button onClick={()=>open('lesson111')}>Part 1.1.1 <ArrowRight size={17}/></button><button onClick={()=>open('lesson112')}>Part 1.1.2 <ArrowRight size={17}/></button><button onClick={()=>open('lesson113')}>Part 1.1.3 <ArrowRight size={17}/></button><button onClick={()=>open('lesson114')}>Part 1.1.4 <ArrowRight size={17}/></button><button onClick={()=>open('lesson115')}>Part 1.1.5 <ArrowRight size={17}/></button></div></div>
          <div className="section-top"><div><span className="eyebrow">YOUR LEARNING PATH</span><h2>Eight progressive engineering phases</h2></div><button className="inline-link" onClick={()=>open('dependency')}>View prerequisites <ArrowRight size={16}/></button></div>
          <div className="phase-cards">{roadmap.phases.map(p=><button className="phase-card" key={p.id} onClick={()=>selectPhase(p.id)}><div className="phase-num">{String(p.id).padStart(2,'0')}</div><div className="phase-meta">PHASE {p.id} <span>·</span> {p.clusters.length} CLUSTERS</div><h3>{p.title}</h3><p>{p.outcome}</p><div className="phase-bottom"><StatusPill status="planned"/><ArrowRight size={19}/></div></button>)}</div>
          <div className="section-top"><div><span className="eyebrow">APPLICATION CONTEXT</span><h2>The inherited PetClinic system</h2></div><button className="inline-link" onClick={()=>open('audit')}>Read source audit <ArrowRight size={16}/></button></div>
          <Topology/>
          <div className="bottom-message"><ShieldCheck size={21}/><div><strong>Evidence-first learning</strong><p>Architecture is source-inspected; no runtime verification is claimed. Every future lesson will link to real engineering checkpoints and diagnostics.</p></div></div>
        </>}
        {view==='clusters'&&<>
          <div className="page-heading"><span className="eyebrow">SCOPE CONTRACT</span><h1>Concept cluster explorer</h1><p>Browse the mechanisms, experiments, failure cases, and evidence obligations for every roadmap cluster. These are specifications, not completed lessons.</p><button className="bp-cluster-access" onClick={()=>open('blueprint')}>Open Cluster 1.1 chapter & part blueprint <ArrowRight size={16}/></button><button className="bp-cluster-access" onClick={()=>open('lesson111')}>Open Part 1.1.1 complete lesson <ArrowRight size={16}/></button><button className="bp-cluster-access" onClick={()=>open('lesson112')}>Open Part 1.1.2 complete lesson <ArrowRight size={16}/></button><button className="bp-cluster-access" onClick={()=>open('lesson113')}>Open Part 1.1.3 complete lesson <ArrowRight size={16}/></button><button className="bp-cluster-access" onClick={()=>open('lesson114')}>Open Part 1.1.4 complete lesson <ArrowRight size={16}/></button><button className="bp-cluster-access" onClick={()=>open('lesson115')}>Open Part 1.1.5 complete lesson <ArrowRight size={16}/></button></div>
          <div className="cluster-layout"><div className="cluster-browser"><div className="phase-selector"><label htmlFor="phase">Engineering phase</label><select id="phase" value={activePhase} onChange={e=>selectPhase(Number(e.target.value))}>{roadmap.phases.map(p=><option key={p.id} value={p.id}>{p.id} — {p.title}</option>)}</select></div><div className="cluster-list" aria-label="Clusters in phase">{active?.clusters.map(c=><button className={selectedId===c.id?'selected':''} key={c.id} onClick={()=>setSelectedId(c.id)}><span>{c.id}</span>{c.title}<ChevronRight size={16}/></button>)}</div></div><div className="cluster-document"><ClusterDetail key={selected.id} cluster={selected} onSelect={selectCluster}/></div></div>
        </>}
        {view==='blueprint'&&<Cluster11Blueprint key={blueprintPart} initialPart={blueprintPart} focusPart={focusBlueprintPart} onOpenLesson={()=>open('lesson111')} onOpenLesson112={()=>open('lesson112')} onOpenLesson113={()=>open('lesson113')} onOpenLesson114={()=>open('lesson114')} onOpenLesson115={()=>open('lesson115')}/>}
        {view==='lesson111'&&<Lesson111 sectionRequest={sectionRequest} onSectionVisible={onVisibleSection}/>}
        {view==='lesson112'&&<Lesson112 sectionRequest={sectionRequest} onSectionVisible={onVisibleSection}/>}
        {view==='lesson113'&&<Lesson113 sectionRequest={sectionRequest} onSectionVisible={onVisibleSection}/>}
        {view==='lesson114'&&<Lesson114 sectionRequest={sectionRequest} onSectionVisible={onVisibleSection}/>}
        {view==='lesson115'&&<Lesson115 sectionRequest={sectionRequest} onSectionVisible={onVisibleSection}/>}
        {view==='dependency'&&<><div className="page-heading"><span className="eyebrow">CAUSAL LEARNING ORDER</span><h1>Engineering dependencies</h1><p>Explore prerequisite relationships before starting a cluster. Networking, Linux, container isolation, control-plane semantics and delivery are intentionally sequenced.</p></div><DependencyView selectCluster={selectCluster}/></>}
        {documents[view]&&<><div className="page-heading"><span className="eyebrow">AUTHORITATIVE REPOSITORY DOCUMENT</span><h1>{titles[view]}</h1><p>{view==='roadmap'?'This is the complete Markdown specification, rendered directly from the tracked authoritative file. No content has been summarized or hidden.':'This document is rendered from its repository source; proposed outcomes are not presented as executed experiments.'}</p></div><div className="doc-toolbar"><span><FileText size={16}/> Read-only tracked source</span><span>{documents[view]!.split('\n').length.toLocaleString()} lines</span></div><DocumentViewer content={documents[view]!}/></>}
        {view==='home'&&<footer className="app-footer">Source-grounded curriculum · Desktop-focused V0.9 · PetClinic engineering repository remains independent</footer>}
      </div>
    </main>

  </div>;
}
export default App;
