import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, ChevronRight, ClipboardList, Code2, ExternalLink, FileText, GitBranch, Network, ShieldCheck, TerminalSquare, TriangleAlert, Users } from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import { lesson112Manuscript as manuscript, lesson112Sections as sections } from '../lesson112Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md?raw';
import identitySource from '../../labs/1.1.2/identity.c?raw';
import runnerSource from '../../labs/1.1.2/run-local.sh?raw';
import javaSource from '../../labs/1.1.2/JavaThreadIdentity.java?raw';
import './lesson112.css';

type Mode = 'guide' | 'explore' | 'evidence' | 'quiz' | 'source';
type Stage = 'base' | 'fork' | 'exec' | 'threads' | 'adopt';
type Resource = 'fork' | 'thread' | 'exec';
const stages: {id:Stage;label:string;owner:string;explain:string;trap:string;next:string}[] = [
 {id:'base',label:'Shell owner',owner:'Existing process',explain:'One shell task has a TGID/PID and a session/process group. The shell has a pathname, inherited descriptors and a user-space address space. These IDs are illustrative.',trap:'Do not infer every command creates another process.',next:'fork creates a child task group'},
 {id:'fork',label:'fork() child',owner:'New child identity',explain:'Kernel creates another process identity, establishes parent relationship, and initially gives child private COW memory semantics. The child normally inherits PGID and SID.',trap:'Fork is not the same as eager physical copying of every memory page.',next:'exec replaces the child image'},
 {id:'exec',label:'execve() image',owner:'Same child PID',explain:'The child retains its process PID on ordinary exec success while executable mappings and user-space runtime state are replaced. Many attributes persist subject to rules.',trap:'A new executable name does not mean a new PID was allocated by exec.',next:'pthread creates native tasks'},
 {id:'threads',label:'pthread workers',owner:'One TGID, distinct TIDs',explain:'Threads share a process identity/typical memory and resources; each thread has an individually schedulable TID and stack. A JVM can have many such native tasks.',trap:'A Linux TID does not equal a Java Thread.getId(), nor imply one request.',next:'parent may exit and child be reparented'},
 {id:'adopt',label:'Reparenting',owner:'Changed PPID, same task',explain:'After an intermediary exits, the surviving child can be adopted by a designated subreaper or namespace init. It keeps its own PID but PPID changes.',trap:'PPID change alone does not prove that the child restarted.',next:'Safely collect time-aligned evidence'}
];
const resourceRows:Record<Resource,{title:string;intro:string;items:{label:string;value:string}[];caution:string}>={
 fork:{title:'fork() · new process, inherited context',intro:'Parent and child begin with related state but distinct process identities.',items:[
 {label:'PID / parent',value:'New child PID; child PPID identifies parent at observation time'},
 {label:'Writable virtual memory',value:'Separate address spaces; initially related via copy-on-write'},
 {label:'File descriptors',value:'Separate descriptor tables can refer to shared open-file descriptions'},
 {label:'PGID / SID',value:'Normally inherited unless explicitly changed'},
 {label:'Completion',value:'Parent should use waitpid or equivalent to account for child outcome'}],caution:'Not every mapping is private: explicitly shared memory has different semantics.'},
 thread:{title:'pthread_create() · distinct TID, shared process',intro:'Native threads typically share the process address space and several resource structures.',items:[
 {label:'PID/TGID',value:'Same process TGID for all threads in the group'},
 {label:'TID / stack',value:'Separate Linux TID, register state and stack per thread'},
 {label:'Memory',value:'Shared address space; concurrency needs correct synchronization'},
 {label:'FD table',value:'Normally shared under Linux pthread implementation'},
 {label:'Ownership',value:'Threads are schedulable tasks, not independent services'}],caution:'Virtual threads, Reactor tasks and other JVM abstractions need not map 1:1 to native Linux TIDs.'},
 exec:{title:'execve() · replace image, preserve identity',intro:'The existing task executes a different image rather than creating a new process.',items:[
 {label:'PID',value:'Ordinarily preserved in single-threaded successful exec'},
 {label:'Code / stack',value:'Prior executable mappings and user-space state replaced'},
 {label:'Arguments',value:'New argv and envp startup vectors supplied by caller'},
 {label:'Descriptors',value:'Many persist; FD_CLOEXEC entries close'},
 {label:'Runtime',value:'New loader/language runtime starts; app readiness is separate'}],caution:'Exec from a nonleader thread has complex Linux semantics; do not extrapolate the toy example.'}
};
const questions=[
 {q:'A process appears with the same numeric PID in snapshots 20 minutes apart. What is the safest conclusion?',a:['The exact same process survived','It could be PID reuse; correlate starttime, namespace and boot identity','Spring Boot restarted without any process exit'],correct:1,why:'PID values can be recycled. An immutable handle such as pidfd (where available) is stronger for subsequent actions.'},
 {q:'A Java process shows one PID and 24 SPID rows. Does that mean 24 services?',a:['Yes, every native thread is a service','No, several TIDs can share one TGID and process address space','Yes, every HTTP request creates a new OS process'],correct:1,why:'Linux reports schedulable tasks. Service and JVM/thread identities are different layers.'},
 {q:'A child writes 99 to a private integer after fork, while the parent still sees 42. What does it prove?',a:['All physical pages were copied at fork time','Ordinary private writable state is independent; COW is consistent with this','Every file descriptor is private'],correct:1,why:'The observed value semantics do not measure physical page copying, RSS or other shared mappings.'},
 {q:'A launcher prints PID 1576 before exec and its new image prints 1576 afterward. Why?',a:['exec installed a new image in the existing process','Two live tasks have the same PID in one namespace','The JVM replaced the kernel'],correct:0,why:'Successful execve ordinarily preserves the PID and replaces the user-space executable image.'},
 {q:'A grandchild survives but its PPID changes after its parent exits. What is the best hypothesis?',a:['The grandchild was necessarily recreated','Reparenting to a subreaper or namespace init','Java Thread ID changed'],correct:1,why:'Ancestry can change without the surviving task obtaining a new PID.'},
 {q:'In a HotSpot thread dump, nid and Java Thread.getId() differ. Which is correct?',a:['One value must be invalid','They represent different ID contracts; correlate native TID with correct dump metadata','Every nid is an HTTP session'],correct:1,why:'A Java API thread ID is not automatically a Linux kernel TID.'},
 {q:'What distinguishes fork and clone with thread-sharing flags?',a:['Clone always creates a process with separate memory','Clone flags can select shared VM/resources; fork typically yields separate process memory semantics','fork always creates a shared-memory thread'],correct:1,why:'Linux clone semantics depend on supplied flags and constraints.'},
 {q:'You need to signal a process based on a PID sampled yesterday. What should you do?',a:['Signal the numeric PID immediately','Use a fresh trusted supervisor/pidfd-based task handle and verify scope before action','Assume /proc snapshots cannot race'],correct:1,why:'A bare PID can be reused; validation and action must avoid time-of-check/time-of-use races.'}
];
const code=[{label:'Linux C identity lab',source:identitySource},{label:'Bounded runner',source:runnerSource},{label:'Java native threads',source:javaSource}];
export default function Lesson112({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('guide');
 const [stage,setStage]=useState<Stage>('base');
 const [resource,setResource]=useState<Resource>('fork');
 const [taskView,setTaskView]=useState<'process'|'threads'>('process');
 const [codeIndex,setCodeIndex]=useState(0);
 const [showEvidence,setShowEvidence]=useState(false);
 const [question,setQuestion]=useState(0);
 const [choice,setChoice]=useState<number|null>(null);
 const currentSection=useRef('lesson112-section-0');
 useEffect(()=>{
  if(!sectionRequest?.nonce)return;
  setMode('guide');
  const frame=window.requestAnimationFrame(()=>document.getElementById(sectionRequest.id)?.scrollIntoView({behavior:'smooth',block:'start'}));
  return ()=>window.cancelAnimationFrame(frame);
 },[sectionRequest?.id,sectionRequest?.nonce]);
 useEffect(()=>{
  if(mode!=='guide')return;
  let frame=0;
  const update=()=>{
   frame=0;let current=sections[0].id;
   for(const s of sections){const node=document.getElementById(s.id);if(node&&node.getBoundingClientRect().top<=185)current=s.id;}
   if(current!==currentSection.current){currentSection.current=current;onSectionVisible?.(current);}
  };
  const handle=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',handle,{passive:true});
  return ()=>{window.removeEventListener('scroll',handle);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,onSectionVisible]);
 const selected=stages.find(s=>s.id===stage)??stages[0];
 const resourceData=resourceRows[resource];
 const quiz=questions[question];
 return <div className="l111 l112">
  <header className="l111-header l112-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.2 · COMPLETE LEARNING MANUSCRIPT V1</div>
   <h1>Linux process identity, <em>ancestry & thread ownership</em></h1>
   <p>Follow the kernel task graph from fork to exec, native threads, changing parents and reused identities. Learn with 23 deep-reading sections, interactive causal models and recorded Linux experiments.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length} continuous sections</span><span><CheckCircle2 size={16}/> Linux lab verified</span><span><TriangleAlert size={16}/> PetClinic runtime not verified</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.2 lesson mode">
    {([['guide','Guided deep reading',BookOpenText],['explore','Identity explorers',Network],['evidence','Practical evidence',TerminalSquare],['quiz','Diagnostic assessment',Activity],['source','Entire manuscript',FileText]] as const).map(([value,label,Icon])=><button key={value} aria-pressed={mode===value} className={mode===value?'active':''} onClick={()=>setMode(value)}><Icon size={16}/>{label}</button>)}
   </div>
  </header>
  {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.2 continuous reader">
   <div className="l111-reading-intro"><span className="l111-reading-label">SOURCE-BASED TECHNICAL READER</span><h2>Identity is scoped, shared and temporal.</h2><p>All 23 sections appear in one uninterrupted document. The expandable course tree jumps to the requested section and tracks your reading position. Every experimental claim remains classified.</p><div className="l111-reading-track"><span>Kernel identity</span><span>Fork / clone / exec</span><span>Linux + JVM labs</span><span>Incident reasoning</span></div></div>
   {sections.map((s,index)=>{
    const body=index===0?s.markdown:s.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
    const kind=index===0?'Orientation':index<=4?'Identity foundations':index<=9?'Execution relationships':index<=14?'Operational evidence':index<=20?'Verified experiments':'Senior/Staff synthesis';
    return <section key={s.id} id={s.id} className={'l111-document-section l111-essay-section '+(index===0?'l111-orientation':'')} aria-label={s.title}>
      {index>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(s.number).padStart(2,'0')}</span><div><span className="l111-essay-kind">{kind} · Part 1.1.2</span><h2>{s.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
      <StudyMarkdown content={body} className="l111-markdown"/>
      {index<sections.length-1&&<div className="l111-section-divider"><span>{String(index+1).padStart(2,'0')} / {String(sections.length-1).padStart(2,'0')}</span><span>Continue reading</span></div>}
    </section>;
   })}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Full depth retained.</strong><p>The manuscript, code labs and evidence remain accessible after reading. No completed mastery status is inferred from scrolling.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">SINGLE AUTHORITATIVE MANUSCRIPT</span><h2>Complete Part 1.1.2 source</h2></div><span>{manuscript.split('\n').length} source lines</span></div><StudyMarkdown content={manuscript}/></section>}
  {mode==='explore'&&<section className="l111-mode-content l112-explore">
   <div className="l111-subhead"><div><span className="l111-kicker">CONCEPTUAL · INTERACTIVE, NOT A LIVE KERNEL</span><h2>Explore the changing task graph</h2><p>Choose a transition to compare identity, ancestry, ownership and what evidence could falsify the model. Numbers below are illustrative.</p></div></div>
   <div className="l112-stage-tabs" role="group" aria-label="Process ancestry sequence">{stages.map((s,i)=><button key={s.id} onClick={()=>setStage(s.id)} aria-pressed={stage===s.id} className={stage===s.id?'active':''}><span>{i+1}</span>{s.label}</button>)}</div>
   <div className="l112-graph" aria-label="Process and thread ancestry visualization">
     <div className="l112-node"><small>Shell / watcher</small><strong>PID 810</strong><span>PPID 790 · PGID 810 · SID 790</span></div>
     <div className="l112-connector">│<br/>▼ {stage==='base'?'identity':'fork/exec'}</div>
     {stage!=='base'&&<div className={'l112-node '+(stage==='adopt'?'adopted':'focus')}><small>{stage==='fork'?'Forked child':stage==='exec'?'Java executable':stage==='threads'?'JVM process':'Adopted descendant'}</small><strong>PID 811</strong><span>{stage==='adopt'?'PPID now 810':'PPID 810'} · TGID 811</span></div>}
     {stage==='threads'&&<div className="l112-workers"><div><small>Kernel task</small><strong>TID 812</strong><span>TGID 811</span></div><div><small>Kernel task</small><strong>TID 813</strong><span>TGID 811</span></div><div><small>Kernel task</small><strong>TID 814</strong><span>TGID 811</span></div></div>}
     {stage==='adopt'&&<p className="l112-ghost">Intermediate PID 809 exited and was reaped; descendant 811 was adopted. Only the ancestry association changes in this illustration.</p>}
   </div>
   <div className="l112-insight"><span className="l111-kicker">{selected.owner}</span><h3>{selected.label}</h3><p>{selected.explain}</p><div><TriangleAlert size={17}/><span>{selected.trap}</span></div><small>Next causal question: {selected.next}</small></div>
   <div className="l111-subhead"><div><span className="l111-kicker">KERNEL TASK IDs</span><h2>One process, or several schedulable tasks?</h2></div></div>
   <div className="l112-switch" role="group" aria-label="Process versus thread identities"><button aria-pressed={taskView==='process'} onClick={()=>setTaskView('process')} className={taskView==='process'?'active':''}>One process</button><button aria-pressed={taskView==='threads'} onClick={()=>setTaskView('threads')} className={taskView==='threads'?'active':''}>One JVM, four native tasks</button></div>
   <div className="l112-table-scroll"><table><thead><tr><th>Execution subject</th><th>PID / TGID</th><th>Native TID</th><th>Owner / distinction</th></tr></thead><tbody>{(taskView==='process'?[['single-threaded process','810','810','Leader TID = TGID in ordinary single-threaded task']]:[['JVM leader','811','811','One thread-group process'],['Native worker A','811','812','Distinct Linux schedulable task'],['Native worker B','811','813','Shared process/address space'],['Native worker C','811','814','Not necessarily one HTTP request']]).map(row=><tr key={row[0]}>{row.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>
   <div className="l111-subhead"><div><span className="l111-kicker">RESOURCE INHERITANCE</span><h2>What gets created, shared or replaced?</h2></div></div>
   <div className="l112-switch" role="group" aria-label="Select Linux operation">{([['fork','fork()'],['thread','pthread_create()'],['exec','execve()']] as const).map(([id,label])=><button key={id} aria-pressed={resource===id} className={resource===id?'active':''} onClick={()=>setResource(id)}>{label}</button>)}</div>
   <div className="l112-resource"><h3>{resourceData.title}</h3><p>{resourceData.intro}</p>{resourceData.items.map(item=><div key={item.label}><strong>{item.label}</strong><span>{item.value}</span></div>)}<footer><TriangleAlert size={16}/>{resourceData.caution}</footer></div>
   <p className="l112-visual-disclaimer">Conceptual diagrams only. Actual lab results, commands and verification caveats are in Practical evidence. The illustrative IDs must not be represented as PetClinic measurements.</p>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content">
    <div className="l111-subhead"><div><span className="l111-kicker">OBSERVATION · PROVENANCE · REPRODUCTION</span><h2>Inspect the Linux identity experiments</h2><p>Four bounded C modes were run in an isolated Debian container. A separate Java sample was compiled and inspected; the actual PetClinic gateway was not executed.</p></div></div>
    <div className="l111-evidence-cards"><div><CheckCircle2 size={20}/><strong>Runtime verified</strong><p>Fork/private values, same-PID exec, four native TIDs, controlled subreaper adoption, standalone Java thread IDs.</p></div><div><TriangleAlert size={20}/><strong>Not verified</strong><p>No PID reuse stress, pidfd experiment, production clone3 sampling or PetClinic JVM startup.</p></div><div><ShieldCheck size={20}/><strong>Bounded and reversible</strong><p>Temporary directory, short sleeps, explicit wait/join, no credentials, no uncontrolled orphans or production changes.</p></div></div>
    <div className="l111-lab-protocol"><h3>Laboratory reasoning contract</h3><div className="l111-protocol-track">{['Prediction','Setup','Execution','Observation','Interpretation','Negative test','Verification','Conclusion'].map((label,i)=><span key={label}><b>{i+1}</b>{label}</span>)}</div></div>
    <div className="l111-code-preview"><div className="l111-code-top"><span><Code2 size={16}/> Checkable experiment source</span><div>{code.map((x,i)=><button key={x.label} aria-pressed={codeIndex===i} className={codeIndex===i?'active':''} onClick={()=>setCodeIndex(i)}>{x.label}</button>)}</div></div><pre><code>{code[codeIndex].source}</code></pre></div>
    <button className="l111-evidence-toggle" aria-expanded={showEvidence} onClick={()=>setShowEvidence(x=>!x)}><FileText size={16}/>{showEvidence?'Hide':'Show'} complete actual evidence <ChevronRight size={15}/></button>
    {showEvidence&&<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-2/EXECUTION_EVIDENCE_V1.md"/>}
    <div className="l111-caution"><TriangleAlert size={17}/><span>Run experiments only in an owned Linux environment. Exact PIDs in the record are ephemeral. A successful React visualization is not OS evidence.</span></div>
  </section>}
  {mode==='quiz'&&<section className="l111-mode-content">
    <div className="l111-subhead"><div><span className="l111-kicker">ADVERSARIAL DIAGNOSIS</span><h2>Explain the causal mechanism</h2><p>Select evidence-driven answers, then read why a competing interpretation fails. This is practice, not an automatic mastery certificate.</p></div><span>CASE {question+1}/{questions.length}</span></div>
    <div className="l111-question"><h3>{quiz.q}</h3><div className="l111-answers">{quiz.a.map((answer,i)=><button key={answer} onClick={()=>setChoice(i)} aria-pressed={choice===i} className={choice===i?'active':''}><b>{String.fromCharCode(65+i)}</b>{answer}</button>)}</div>{choice!==null&&<div className={'l111-feedback '+(choice===quiz.correct?'correct':'incorrect')}><strong>{choice===quiz.correct?'Mechanistically supported':'Weaker inference'}</strong><p>{quiz.why}</p></div>}<div className="l111-buttons"><button disabled={!question} onClick={()=>{setQuestion(x=>x-1);setChoice(null)}}><ArrowLeft size={16}/> Previous case</button><button disabled={question===questions.length-1} onClick={()=>{setQuestion(x=>x+1);setChoice(null)}}>Next case <ArrowRight size={16}/></button></div></div>
    <div className="l111-staff"><ClipboardList size={20}/><div><strong>Staff-level extension</strong><p>Describe the precise Linux identity and observation scope, write two competing explanations, and choose the least invasive falsifying probe before proposing an intervention.</p></div></div>
   </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic baseline <code>e8b747ab</code> unchanged · next Part 1.1.3</span></div><a href="https://github.com/fasiltadesse22/devops-platform-engineering-academy/tree/main/docs/lessons/cluster-1-1" target="_blank" rel="noreferrer">Lesson source <ExternalLink size={14}/></a><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'})}}>Full manuscript <Users size={15}/></button></footer>
 </div>;
}
