import {useCallback,useEffect,useRef,useState} from 'react';
import {Activity,ArrowLeft,ArrowRight,BookOpenText,CheckCircle2,ChevronRight,ClipboardList,Code2,FileText,GitBranch,Network,RotateCcw,ShieldCheck,TerminalSquare,TriangleAlert} from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson115Manuscript as manuscript,lesson115Sections as sections} from '../lesson115Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-5/EXECUTION_EVIDENCE_V1.md?raw';
import cSource from '../../labs/1.1.5/lifecycle_lab.c?raw';
import nsSource from '../../labs/1.1.5/namespace-probe.sh?raw';
import runnerSource from '../../labs/1.1.5/run-local.sh?raw';
import './lesson115.css';

type Mode='guide'|'lifecycle'|'zombie'|'adoption'|'namespace'|'wait'|'evidence'|'diagnosis'|'source';
type Stage='forked'|'executing'|'exited'|'zombie'|'reaped';
type Adoption='subreaper'|'namespace-init';
type Wait='living'|'wnowait'|'reaped'|'echild';
const stages:{id:Stage;title:string;trigger:string;kernel:string;parent:string;proof:string;trap:string}[]=[
 {id:'forked',title:'Created by fork()',trigger:'Parent executes fork() and receives child PID.',kernel:'New task/process identity and inheritance context established.',parent:'Retains child PID and status ownership.',proof:'Child PID, PPID and starttime; no exit status yet.',trap:'A new pthread TID is not necessarily a separate waitable child process.'},
 {id:'executing',title:'Running or waiting',trigger:'Child executes, blocks, wakes or is scheduled.',kernel:'Task state changes between eligible/executing and waiting conditions.',parent:'May do other work or wait; no terminal status is yet available.',proof:'Transient ps/procfs state, interval CPU and process ancestry.',trap:'S is not Z. A sleeping child is still live.'},
 {id:'exited',title:'Exit handling',trigger:'Child returns or calls exit/_exit or dies from a signal.',kernel:'Releases most execution resources and prepares the parent-facing outcome.',parent:'May receive SIGCHLD, but notification does not equal reaping.',proof:'Parent wait status or a short-lived retained Z record.',trap:'Child exit and completed parent wait are distinct events.'},
 {id:'zombie',title:'Exited, still waitable',trigger:'Child exited and parent has not yet consumed eligible exit status.',kernel:'Minimal waitable identity/status retained; no user instructions execute.',parent:'Must wait/reap (unless applicable auto-reap behavior).',proof:'STAT Z or /proc State: Z before wait; status via waitpid.',trap:'SIGKILL cannot make an already-exited zombie execute or reap itself.'},
 {id:'reaped',title:'Status consumed',trigger:'Eligible parent or designated subreaper calls wait/waitpid, or auto-reaping applies.',kernel:'Remaining waitable record is removed.',parent:'Has obtained result and discharged this child wait responsibility.',proof:'waitpid returns child and status; further matching wait gets ECHILD.',trap:'WNOWAIT observes status but explicitly leaves it waitable.'}
];
const cases=[
 {q:'One child appears as Z under a healthy parent. Which action actually removes the waitable record?',answers:['Send SIGKILL to the zombie','The eligible parent/reaper collects it using wait()/waitpid()','Change its CPU affinity'],correct:1,why:'The child has already ceased execution. Its status remains until a valid reaper consumes it.',probe:'Inspect parent PID/starttime, child Z state, wait status and after-wait disappearance.'},
 {q:'A child PPID changes to 1 while State remains S. What is proven?',answers:['It is a zombie','It has a different current parent and is still alive at the sample','Every descendant has been killed'],correct:1,why:'Orphaning/reparenting and zombie status are independent phenomena.',probe:'Compare original/current PPID, namespace mapping and State across timestamped samples.'},
 {q:'Three children exited but SIGCHLD handler ran once. What should the parent do?',answers:['Call waitpid exactly once','Drain all eligible child statuses with a bounded nonblocking wait loop','Assume two children are still running'],correct:1,why:'SIGCHLD is a standard signal and notifications may coalesce.',probe:'Loop waitpid(-1, WNOHANG); validate three matching statuses and ECHILD.'},
 {q:'waitid(WNOWAIT) returned exit code 33. What remains true?',answers:['Child was already reaped','The child remains waitable until a final wait consumes it','SIGKILL must be delivered'],correct:1,why:'WNOWAIT intentionally observes without consuming the exit result.',probe:'Check Z state, then waitpid and verify ECHILD on a second wait.'},
 {q:'Why might a grandchild be adopted by PID 70 instead of PID 1?',answers:['Any process with PID 70 adopts children','PID 70 may be the nearest living eligible ancestor subreaper','PPID has no meaning after a parent exit'],correct:1,why:'Linux subreaper ancestry influences orphan adoption.',probe:'Verify PR_SET_CHILD_SUBREAPER, original ancestry, new PPID and wait result.'},
 {q:'What happens to the subreaper attribute across fork and exec?',answers:['Inherited across fork, reset by exec','Not inherited by fork/clone, retained across execve','Always inherited by grandchildren'],correct:1,why:'The attribute remains on a process across image replacement but is not copied to new children.',probe:'Inspect Linux PR_SET_CHILD_SUBREAPER documentation and relevant controlled experiment.'},
 {q:'A JVM reports 200 native TIDs. Does that demonstrate 200 unreaped child processes?',answers:['Yes, each pthread is a zombie candidate','No: distinguish thread-group tasks from independently forked child PIDs','Yes, unless CPU utilization is low'],correct:1,why:'Thread count and subprocess exit-status retention have different ownership APIs.',probe:'Compare /proc/TGID/task with ps --ppid and Z child records.'},
 {q:'Inside a child PID namespace, init PID 1 exits. Which assumption is correct?',answers:['All children necessarily drain HTTP gracefully','Kernel namespace lifecycle can force-terminate remaining tasks','Host PID 1 has also exited'],correct:1,why:'Namespace init has distinct lifecycle semantics; the event does not imply application drain or host init termination.',probe:'Confirm PID namespace identity and runtime logs; never experiment against host PID 1.'},
 {q:'waitpid(-1, &status, WNOHANG) returns 0. Which meaning is correct?',answers:['There are no living children','No matching reportable child state change exists at this instant','The reaping loop completed for every child'],correct:1,why:'0 is not ECHILD. The caller must return to event loop and wait for a future event.',probe:'Check the child map and repeat only after a correctly coordinated notification.'},
 {q:'Should a gateway team add a lightweight init wrapper after seeing unexplained p99 latency?',answers:['Yes, an init always improves latency','Only if child-process ownership/reaping evidence justifies it and signal forwarding is tested','Yes, whenever Java is PID 1'],correct:1,why:'Init/reaping solves a lifecycle problem, not every performance symptom, and changes shutdown ownership.',probe:'Pin actual launcher/PID namespace, process child/threads and missing waits before selecting an implementation.'}
];
const modes:[Mode,string,typeof BookOpenText][]=[
 ['guide','Guided reading',BookOpenText],
 ['lifecycle','Lifecycle map',Activity],
 ['zombie','Zombie & reaping',RotateCcw],
 ['adoption','Orphans & subreapers',GitBranch],
 ['namespace','Namespace PID 1',Network],
 ['wait','Wait workbench',ClipboardList],
 ['evidence','Actual lab evidence',TerminalSquare],
 ['diagnosis','Incident assessment',ShieldCheck],
 ['source','Full manuscript',FileText]
];
const sourceFiles=[{label:'Linux C lab',code:cSource},{label:'Bounded runner',code:runnerSource},{label:'Optional namespace',code:nsSource}];

export default function Lesson115({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('guide');
 const [stage,setStage]=useState<Stage>('forked');
 const [zombieStep,setZombieStep]=useState(0);
 const [adoption,setAdoption]=useState<Adoption>('subreaper');
 const [parentExited,setParentExited]=useState(false);
 const [childExited,setChildExited]=useState(false);
 const [adoptedReaped,setAdoptedReaped]=useState(false);
 const [initExited,setInitExited]=useState(false);
 const [wait,setWait]=useState<Wait>('living');
 const [showEvidence,setShowEvidence]=useState(false);
 const [sourceIndex,setSourceIndex]=useState(0);
 const [caseIndex,setCaseIndex]=useState(0);
 const [answer,setAnswer]=useState<number|null>(null);
 const current=useRef('lesson115-section-0');
 const visible=useCallback((id:string)=>onSectionVisible?.(id),[onSectionVisible]);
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
   frame=0;let id=sections[0].id;
   for(const s of sections){const el=document.getElementById(s.id);if(el&&el.getBoundingClientRect().top<=185)id=s.id;}
   if(current.current!==id){current.current=id;visible(id);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,visible]);
 const selected=stages.find(s=>s.id===stage)!;
 const parentLabel=parentExited?adoption==='subreaper'?'Supervisor / subreaper R':'Namespace init PID 1':'Intermediate parent P';
 const zombieLabels=['Create a child','Let the child exit','Inspect retained zombie','Call waitpid()','Reaped: no waitable record'];
 const waitDescription:Record<Wait,{name:string;result:string;state:string;meaning:string;limit:string}>={
  living:{name:'Child still executing',result:'waitpid(..., WNOHANG) → 0',state:'S/R (possible)',meaning:'No terminal status available yet; child continues executing or waiting.',limit:'A state snapshot cannot prove all future exits.'},
  wnowait:{name:'Exit observed, not consumed',result:'waitid(P_PID, ..., WEXITED | WNOWAIT) → 0',state:'Z (observed in Lab F)',meaning:'siginfo_t records child exit 33, but child remains waitable.',limit:'WNOWAIT does not reap. This distinction is actual tested lab behavior.'},
  reaped:{name:'Parent collects child',result:'waitpid(child, ...) → child PID, exit 33',state:'No remaining waitable child',meaning:'The parent has consumed the retained exit status.',limit:'Subsequent same-PID checks must account for PID reuse outside this bounded lab.'},
  echild:{name:'Another wait after reaping',result:'waitpid(child, ...) → -1, ECHILD',state:'No matching waitable child',meaning:'There is no eligible child status left to collect.',limit:'ECHILD can also arise under other policies such as explicit SIGCHLD ignore.'}
 };
 const observed=waitDescription[wait];
 const quiz=cases[caseIndex];
 const adoptionLabel=adoption==='subreaper'?'Nearest living ancestor subreaper':'Relevant PID namespace init';
 return <div className="l111 l115">
  <header className="l111-header l115-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.5 · ACADEMY V0.9 · COMPLETE MANUSCRIPT</div>
   <h1>PID 1, zombies, orphans & <em>child reaping</em></h1>
   <p>Who is responsible after a child exits? Reconstruct retained exit status, adoption, subreapers and PID namespace boundaries using real bounded Linux evidence and independent diagnostic reasoning.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length-1} deep sections</span><span><CheckCircle2 size={16}/> Bounded lifecycle laboratory</span><span><TriangleAlert size={16}/> PetClinic runtime not measured</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.5 learning modes">{modes.map(([id,label,Icon])=><button key={id} aria-pressed={mode===id} className={mode===id?'active':''} onClick={()=>setMode(id)}><Icon size={16}/>{label}</button>)}</div>
  </header>
  {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.5 complete continuous reading">
   <div className="l111-reading-intro"><span className="l111-reading-label">UNABRIDGED · EVIDENCE-CLASSIFIED · CONTINUOUS</span><h2>Termination is not the end of ownership.</h2><p>All {sections.length-1} substantive sections are readable continuously. Expand Chapter C02 → Part 1.1.5 to jump to any section without collapsing the narrative.</p><div className="l111-reading-track"><span>Exit & status</span><span>Waiting & SIGCHLD</span><span>Orphans & PID 1</span><span>Controlled labs</span><span>Staff diagnosis</span></div></div>
   {sections.map((section,i)=>{
    const body=i===0?section.markdown:section.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
    const group=i===0?'Orientation':i<=11?'Exit & wait semantics':i<=20?'Adoption & PID 1':i<=23?'Production diagnosis':i<=30?'Evidence-based labs':'Mastery & synthesis';
    return <section key={section.id} id={section.id} className={'l111-document-section l111-essay-section '+(i===0?'l111-orientation':'')} aria-label={section.title}>
      {i>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(section.number).padStart(2,'0')}</span><div><span className="l111-essay-kind">{group} · Part 1.1.5</span><h2>{section.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
      <StudyMarkdown content={body} className="l111-markdown"/>
      {i<sections.length-1&&<div className="l111-section-divider"><span>{String(i+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
    </section>;
   })}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Entire manuscript preserved.</strong><p>Source and CI checks cannot certify independent Staff-level mastery. Reproduce a lab, explain a negative case and defend your incident diagnosis.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">COMPLETE AUTHORITATIVE SOURCE</span><h2>Entire Part 1.1.5 manuscript</h2></div><span>{manuscript.split('\n').length} lines</span></div><StudyMarkdown content={manuscript}/></section>}
  {mode==='lifecycle'&&<section className="l111-mode-content l115-workbench">
    <div className="l111-subhead"><div><span className="l111-kicker">TEACHING STATE MODEL · NOT A KERNEL TRACE</span><h2>From child creation to last waitable status</h2><p>Select a transition to inspect its trigger, retained kernel resources, parent responsibility and evidence.</p></div></div>
    <div className="l115-lifecycle-track" role="group" aria-label="Child lifecycle stage">{stages.map((s,i)=><button key={s.id} aria-pressed={stage===s.id} className={stage===s.id?'active':''} onClick={()=>setStage(s.id)}><span>{String(i+1).padStart(2,'0')}</span><strong>{s.title}</strong></button>)}</div>
    <div className="l115-detail"><span className="l111-kicker">{selected.id.toUpperCase()} · CAUSAL MODEL</span><h3>{selected.trigger}</h3><dl><div><dt>Kernel mechanism</dt><dd>{selected.kernel}</dd></div><div><dt>Parent/reaper duty</dt><dd>{selected.parent}</dd></div><div><dt>Observable evidence</dt><dd>{selected.proof}</dd></div><div><dt>False inference to avoid</dt><dd>{selected.trap}</dd></div></dl></div>
    <div className="l115-evidence-line"><TriangleAlert size={17}/> Auto-reap configurations and prompt wait can make the Z interval too brief to sample; this is not a guarantee that every child remains visibly zombie.</div>
   </section>}
  {mode==='zombie'&&<section className="l111-mode-content l115-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">CONCEPTUAL STATE MACHINE · ALIGNED WITH ACTUAL LAB B</span><h2>Create, exit, inspect, then reap</h2><p>This button-driven story models one owned child. No real process is created by the browser; the actual C experiment lives in the evidence tab.</p></div></div>
   <div className="l115-zombie-visual"><div className="l115-parent"><strong>Parent · PID 500</strong><span>Owns child completion and wait outcome</span></div><div className="l115-tree-line"/><div className={'l115-child '+(zombieStep>=2&&zombieStep<=3?'zombie':'')}><span>Child · PID 501 (illustrative)</span><strong>{zombieStep===0?'Not created':zombieStep===1?'Alive / running':zombieStep===2||zombieStep===3?'Z · exited, status retained':'Reaped · no child entry'}</strong><small>{zombieStep===2||zombieStep===3?'Cannot execute; SIGKILL cannot reap':'Process lifecycle owned by parent'}</small></div></div>
   <div className="l115-metrics"><div><small>Currently running child</small><strong>{zombieStep===1?'1':'0'}</strong></div><div><small>Waitable zombie</small><strong>{zombieStep===2||zombieStep===3?'1':'0'}</strong></div><div><small>Final wait consumed?</small><strong>{zombieStep===4?'Yes':'No'}</strong></div></div>
   <div className="l115-actions"><button onClick={()=>setZombieStep(s=>Math.min(4,s+1))} disabled={zombieStep===4}>{zombieStep===4?'Completed':zombieLabels[zombieStep]} <ArrowRight size={16}/></button><button className="secondary" onClick={()=>setZombieStep(0)}><RotateCcw size={16}/> Reset story</button></div>
   <div className="l115-detail"><span className="l111-kicker">ACTUAL LAB B EVIDENCE</span><h3>Z before wait, disappeared after wait</h3><p>Lab B uses one child and verifies its Z state, attempts SIGKILL only against the already-exited owned child, then calls waitpid() and checks its procfs entry. The captured result belongs to the CI runner, not this animation.</p></div>
  </section>}
  {mode==='adoption'&&<section className="l111-mode-content l115-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">TOPOLOGY MODEL · SUBREAPER CASE HAS BOUNDED LAB EVIDENCE</span><h2>Orphan adoption does not imply zombie state</h2><p>Select the eligible adopter, let an intermediate parent exit, then end and reap the grandchild. All example PIDs are illustrative.</p></div></div>
   <div className="l115-choice-row" role="group" aria-label="Orphan adopter">{([{id:'subreaper',label:'Ancestor subreaper'},{id:'namespace-init',label:'Namespace PID 1'}] as const).map(x=><button key={x.id} className={adoption===x.id?'active':''} aria-pressed={adoption===x.id} onClick={()=>{setAdoption(x.id);setParentExited(false);setChildExited(false);setAdoptedReaped(false);}}>{x.label}</button>)}</div>
   <div className="l115-adoption-tree">
      <div className="l115-tree-node origin"><small>Adopter</small><strong>{adoptionLabel}</strong><span>PID {adoption==='subreaper'?'70':'1'}</span></div>
      <span className="l115-tree-arrow">↓</span>
      <div className={'l115-tree-node '+(parentExited?'gone':'')}><small>Intermediate launcher</small><strong>Parent PID 80</strong><span>{parentExited?'Exited; its parent relationship ended':'Alive, owns child'}</span></div>
      <span className="l115-tree-arrow">↓</span>
      <div className={'l115-tree-node '+(childExited&&!adoptedReaped?'zombie':'')}><small>Grandchild</small><strong>PID 90 · PPID {parentExited?(adoption==='subreaper'?'70':'1'):'80'}</strong><span>{adoptedReaped?'Reaped':childExited?'Exited, waitable':parentExited?'Orphaned and still alive':'Alive'}</span></div>
   </div>
   <div className="l115-actions"><button disabled={parentExited} onClick={()=>setParentExited(true)}>Exit intermediate parent</button><button disabled={!parentExited||childExited} onClick={()=>setChildExited(true)}>Let grandchild exit</button><button disabled={!childExited||adoptedReaped} onClick={()=>setAdoptedReaped(true)}>Adopter waitpid()</button><button className="secondary" onClick={()=>{setParentExited(false);setChildExited(false);setAdoptedReaped(false);}}><RotateCcw size={15}/> Reset</button></div>
   <div className="l115-detail"><span className="l111-kicker">REAL EVIDENCE BOUNDARY</span><h3>{adoption==='subreaper'?'Verified C/D scenario uses PR_SET_CHILD_SUBREAPER':'Namespace init branch is conceptual unless optional Lab G succeeded'}</h3><p>After the intermediate parent exits, the grandchild can remain alive and report a new PPID. The controlled Linux lab uses a designated subreaper so it can collect the grandchild itself. Without an eligible subreaper, the relevant namespace init adopts it; this browser model does not execute namespace creation.</p></div>
  </section>}
  {mode==='namespace'&&<section className="l111-mode-content l115-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">DOCUMENTED NAMESPACE SEMANTICS · ILLUSTRATIVE PID NUMBERS</span><h2>Host PID is not child-namespace PID</h2><p>Explore how one task has two identities and why namespace init exit affects remaining tasks. Never signal a real host PID 1.</p></div></div>
   <div className="l115-namespace-columns"><div><span className="l111-kicker">ANCESTOR / HOST NAMESPACE</span><h3>Host PID mapping</h3><div className="l115-ns-process">Host PID 9001 <small>same task as namespace PID 1</small></div><div className="l115-ns-process">Host PID 9002 <small>same task as namespace PID 2</small></div></div><div><span className="l111-kicker">DISPOSABLE CHILD PID NAMESPACE</span><h3>Namespace-visible mapping</h3><div className={'l115-ns-process '+(initExited?'gone':'')}>PID 1 · init <small>{initExited?'Exited':'Owns adopted children / reaping'}</small></div><div className={'l115-ns-process '+(initExited?'gone':'')}>PID 2 · worker <small>{initExited?'Kernel-terminated with namespace init exit':'Running / waiting'}</small></div></div></div>
   <div className="l115-actions"><button onClick={()=>setInitExited(v=>!v)}>{initExited?'Restore conceptual namespace':'Simulate namespace init exit'}</button></div>
   <div className="l115-evidence-line"><TriangleAlert size={17}/> This illustrates Linux pid_namespaces(7) behavior, not a live signal. The optional unshare lab reports its own VERIFIED or BLOCKED status separately, depending on runner permissions.</div>
   <div className="l115-detail"><span className="l111-kicker">PRODUCTION INTERPRETATION</span><h3>PID 1 is a lifecycle owner, not automatically a correct supervisor</h3><p>Host init, namespace init, a subreaper and a direct Java executable can represent different ownership layers. The PetClinic Dockerfile's exec-form entrypoint does not by itself prove a particular running container's child-reaping, signal or shutdown behavior.</p></div>
  </section>}
  {mode==='wait'&&<section className="l111-mode-content l115-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">WAITID / WAITPID DIFFERENTIAL DIAGNOSIS</span><h2>Observation and reaping are separate acts</h2><p>Compare a living child, a WNOWAIT peek, the final wait and a subsequent ECHILD. The WNOWAIT sequence was exercised in the bounded C lab.</p></div></div>
   <div className="l115-choice-row" role="group" aria-label="Wait status observation">{([{id:'living',label:'Still alive'},{id:'wnowait',label:'WNOWAIT peek'},{id:'reaped',label:'Final waitpid'},{id:'echild',label:'After reaping'}] as const).map(x=><button key={x.id} className={wait===x.id?'active':''} aria-pressed={wait===x.id} onClick={()=>setWait(x.id)}>{x.label}</button>)}</div>
   <div className="l115-wait-metrics"><div><small>System call result</small><strong>{observed.result}</strong></div><div><small>Observed/reasoned task state</small><strong>{observed.state}</strong></div></div>
   <div className="l115-detail"><span className="l111-kicker">{observed.name}</span><h3>{observed.meaning}</h3><p>{observed.limit}</p><p>Always distinguish a parent wait status from ps/procfs snapshots. ECHILD and WNOHANG=0 answer different questions.</p></div>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">ACTUAL BOUNDED LINUX EVIDENCE · NO PETCLINIC RUNTIME</span><h2>Observe child identity, Z state, adoption, wait and cleanup</h2><p>Laboratories A–F/H run as disposable C processes; optional PID namespace experiment G explicitly reports BLOCKED if unavailable. All source and captured CI output are preserved in the separate evidence record.</p></div></div>
   <div className="l111-evidence-cards"><div><CheckCircle2 size={20}/><strong>Runnable experiments</strong><p>Normal exit, Z and reaping, live orphan, subreaper adoption, SIGCHLD drain, WNOWAIT, task/thread comparison.</p></div><div><TriangleAlert size={20}/><strong>Conditional experiment</strong><p>PID namespace creation can be denied by the runner. Never infer namespace runtime from conceptual graphics.</p></div><div><ShieldCheck size={20}/><strong>Safety</strong><p>Small owned child sets, short timeouts, explicit wait and joins, no host PID1 manipulation, no child storms.</p></div></div>
   <div className="l111-lab-protocol"><h3>Prediction → operation → observation → disproof → verification</h3><div className="l111-protocol-track">{['Predict','Create','Observe','Interpret','Challenge','Reap','Verify','Conclude'].map((x,i)=><span key={x}><b>{i+1}</b>{x}</span>)}</div></div>
   <div className="l111-code-preview"><div className="l111-code-top"><span><Code2 size={17}/> Reproducible source</span><div>{sourceFiles.map((f,i)=><button key={f.label} aria-pressed={sourceIndex===i} className={sourceIndex===i?'active':''} onClick={()=>setSourceIndex(i)}>{f.label}</button>)}</div></div><pre><code>{sourceFiles[sourceIndex].code}</code></pre></div>
   <button className="l111-evidence-toggle" aria-expanded={showEvidence} onClick={()=>setShowEvidence(v=>!v)}><FileText size={17}/>{showEvidence?'Hide':'Show'} complete actual lifecycle evidence <ChevronRight size={15}/></button>
   {showEvidence&&<StudyMarkdown content={evidence}/>}
  </section>}
  {mode==='diagnosis'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">SENIOR/STAFF · ADVERSE CASE ASSESSMENT</span><h2>Find the reaping owner before selecting a fix</h2><p>Challenge the same symptom with competing hypotheses and an evidence plan. Answering multiple choice is not the same as independent mastery.</p></div><span>CASE {caseIndex+1}/{cases.length}</span></div>
   <div className="l111-question"><h3>{quiz.q}</h3><div className="l111-answers">{quiz.answers.map((text,i)=><button key={text} aria-pressed={answer===i} className={answer===i?'active':''} onClick={()=>setAnswer(i)}><b>{String.fromCharCode(65+i)}</b>{text}</button>)}</div>
    {answer!==null&&<div className={'l111-feedback '+(answer===quiz.correct?'correct':'incorrect')}><strong>{answer===quiz.correct?'Supported causal inference':'Insufficient evidence'}</strong><p>{quiz.why}</p><p><b>Falsifying/safe probe:</b> {quiz.probe}</p></div>}
    <div className="l111-buttons"><button disabled={caseIndex===0} onClick={()=>{setCaseIndex(x=>x-1);setAnswer(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={caseIndex===cases.length-1} onClick={()=>{setCaseIndex(x=>x+1);setAnswer(null);}}>Next <ArrowRight size={16}/></button></div>
   </div>
   <div className="l111-staff"><ClipboardList size={20}/><div><strong>Staff-level extension</strong><p>Brief the incident commander on rising Z counts, specify the actual parent/reaper and namespace, demonstrate safe collection, and defend whether a launcher, child-reaping loop or lightweight init change is justified.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic source SHA <code>e8b747ab</code> unchanged · next Part 1.1.6 systemd supervision</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Complete manuscript <BookOpenText size={15}/></button></footer>
 </div>;
}
