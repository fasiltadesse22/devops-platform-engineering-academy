import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, ChevronRight, ClipboardList, Code2, FileText, GitBranch, Network, ShieldCheck, TerminalSquare, TriangleAlert } from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson113Sections as sections,lesson113Manuscript as manuscript} from '../lesson113Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md?raw';
import cSource from '../../labs/1.1.3/task_states.c?raw';
import runnerSource from '../../labs/1.1.3/run-local.sh?raw';
import './lesson113.css';

type Mode='guide'|'state'|'timeline'|'queue'|'threads'|'diagnosis'|'evidence'|'quiz'|'source';
type State='R'|'RUNNING'|'S'|'D'|'T'|'Z';
const stateCases:{id:State;title:string;meaning:string;trigger:string;probe:string;trap:string;example:string}[]=[
{id:'R',title:'Runnable / eligible',meaning:'Eligible for CPU execution; ps R may also include a task actually on CPU.',trigger:'Wake, preemption, work available or return to runnable state',probe:'ps STAT plus interval CPU and supported scheduler runnable-wait counters',trap:'R does not prove continuous CPU execution.',example:'Two busy workers are pinned to one allowed CPU: each accumulates less CPU than wall time.'},
{id:'RUNNING',title:'Executing on CPU',meaning:'Currently consuming CPU execution time; it is not a separate public ps state letter.',trigger:'Scheduler chooses an eligible task to execute',probe:'Thread CPU time changes, samples, run-queue/scheduler observations',trap:'A single R sample cannot prove this exact moment.',example:'The standalone CPU loop used 486.02 ms of CPU over 486.09 ms wall.'},
{id:'S',title:'Interruptible sleeping',meaning:'Not asking for CPU while waiting for a timer, event, synchronization or blocking I/O.',trigger:'Task issues a wait; later relevant event can wake it',probe:'ps S, procfs State, wchan (if permitted), low CPU delta and event timing',trap:'S does not automatically mean slow I/O or a broken application.',example:'The pipe reader waited 310.14 ms while consuming 0.03 ms CPU.'},
{id:'D',title:'Uninterruptible wait',meaning:'Task is in a kernel wait class that is not normally interruptible by signals at that point.',trigger:'A kernel operation awaits a condition in a protected wait path',probe:'State D, time trend, wchan/stack where allowed and related resource evidence',trap:'Do not assume every D snapshot is permanent or immediately killable.',example:'Deliberately not induced in the lab; only documentary/mechanistic treatment.'},
{id:'T',title:'Stopped / traced (T,t)',meaning:'Stopped or trace-stopped tasks are not equivalent to event sleep or normal runnable work.',trigger:'Job-control stop, tracing or related lifecycle event',probe:'State with parent/supervisor history; later signal lesson',trap:'Stopped does not necessarily mean crashed.',example:'Recognition-only here; Part 1.1.4 owns signal delivery.'},
{id:'Z',title:'Zombie / exited task record',meaning:'Process already exited but its waitable record is not yet fully reaped.',trigger:'Exit before parent completes wait/reaping',probe:'State Z and parent/wait context',trap:'A zombie is not executing your API request.',example:'Recognition-only; Part 1.1.5 covers reaping and PID 1.'}
];
type Profile='cpu'|'sleep'|'contend';
const profiles:Record<Profile,{label:string;segments:{kind:'cpu'|'runnable'|'event';ms:number}[];summary:string;measured:string}>={
 cpu:{label:'CPU execution',segments:[{kind:'cpu',ms:480},{kind:'runnable',ms:20}],summary:'Illustration: task has CPU most of this interval. It can be preempted briefly.',measured:'Actual isolated CPU case: 486.09 ms wall / 486.02 ms CPU.'},
 sleep:{label:'Event waiting',segments:[{kind:'cpu',ms:5},{kind:'event',ms:475},{kind:'cpu',ms:20}],summary:'Illustration: task waits for an event, so CPU time stays small despite elapsed time.',measured:'Actual timer case: 480.11 ms wall / 0.03 ms CPU.'},
 contend:{label:'Runnable contention',segments:[{kind:'cpu',ms:120},{kind:'runnable',ms:100},{kind:'cpu',ms:105},{kind:'runnable',ms:115},{kind:'cpu',ms:60}],summary:'Illustration: task repeatedly competes for CPU; runnable wait is different from event sleep.',measured:'Actual pinned worker A: 450.00 ms wall / 230.50 ms CPU / 56 involuntary switches.'}
};
const observed=[
{id:'cpu',label:'CPU loop',wall:486.09,cpu:486.02,vol:0,invol:2,signal:'Executing dominates this bounded sample',caveat:'Not proof of sustained host saturation.'},
{id:'sleep',label:'Timer sleep',wall:480.11,cpu:.03,vol:1,invol:0,signal:'Deliberate event wait; little task CPU',caveat:'Not evidence of a failing device.'},
{id:'pipe',label:'Pipe reader',wall:310.14,cpu:.03,vol:1,invol:0,signal:'Blocked until parent writes one byte',caveat:'Not an HTTP request or Netty sample.'},
{id:'worker',label:'Pinned competing A',wall:450,cpu:230.50,vol:0,invol:56,signal:'CPU competition on a single allowed core',caveat:'Wall minus CPU is not always runnable-queue wait.'},
{id:'response-cpu',label:'CPU duration analogue',wall:220,cpu:219.59,vol:0,invol:3,signal:'220 ms elapsed due largely to execution',caveat:'Not real network request telemetry.'},
{id:'response-wait',label:'Waiting duration analogue',wall:220.12,cpu:.03,vol:1,invol:0,signal:'Similar elapsed duration; negligible CPU',caveat:'Not real network request telemetry.'}
];
type Case={q:string;answers:string[];correct:number;why:string;probe:string};
const cases:Case[]=[
{q:'A gateway request has 3 seconds latency and the host reports 4% CPU. What is proven?',answers:['Browser must be the bottleneck','Only a low aggregate CPU observation; request/dependency waits remain possible','Gateway code cannot block'],correct:1,why:'Host utilization does not identify a request critical path, task state or downstream delay.',probe:'Trace the slow route, verify native thread IDs and collect time-aligned dependency spans.'},
{q:'A native thread is sampled as R at one instant. Which statement is defensible?',answers:['It is eligible/running, but not necessarily on CPU at that instant','It has consumed CPU for the whole prior second','It must be waiting on a socket'],correct:0,why:'R combines runnable and running; a snapshot is not an interval.',probe:'Compare CPU clock and supported scheduler runnable-wait deltas.'},
{q:'Two tasks are pinned to one permitted CPU. Both use about 225 ms CPU over 450 ms elapsed. What is supported?',answers:['Each thread necessarily slept for 225 ms','CPU competition is plausible and confirmed by controlled affinity plus switches','Their HTTP latency must be 450 ms'],correct:1,why:'The experimental constraint and counters support CPU contention, not request attribution.',probe:'Verify affinity, per-task execution and involuntary context switches.'},
{q:'One task waits 310 ms in a pipe and uses 0.03 ms CPU. What is the causal mechanism?',answers:['A deliberate event wait blocked progress until the write','Kernel was using CPU continuously during read','High system load is proven'],correct:0,why:'Elapsed waiting time need not accumulate thread CPU execution.',probe:'Correlate pipe write event and blocking read, plus state and CPU clock.'},
{q:'A JVM PID shows Rl and Sl across different SPIDs. What should you infer?',answers:['A single process may contain running/runnable and sleeping native threads','Two separate JVM replicas exist','All HTTP requests are blocked'],correct:0,why:'The first letter is task state; l is the multithreaded modifier.',probe:'Read /proc/<tgid>/task/<tid>/status and time-aligned per-thread counters.'},
{q:'Load average rises while CPU utilization remains modest. Which possibility is real?',answers:['Load is identical to percent CPU','Some tasks may contribute via uninterruptible waits, scope must be checked','The server has exactly 100 runnable threads'],correct:1,why:'Linux load includes runnable plus some uninterruptible waiting tasks and averages over time.',probe:'Sample R/D populations and comparable host/cgroup CPU context.'},
{q:'A reviewer calculates wall minus CPU and calls the entire difference run-queue delay. What is wrong?',answers:['It also includes event waits, sleeping and other off-CPU periods','CPU time always exceeds wall time for one thread','The result is a JVM Thread ID'],correct:0,why:'Run-queue wait requires its own supported counter; the residual is not causally unique.',probe:'Read schedstat if enabled and triangulate with state/wchan/trace.'},
{q:'The team wants to send SIGKILL to a task observed in D. What is safe to say?',answers:['It guarantees immediate exit','The signal may remain pending until the kernel wait permits handling','D proves a Java memory leak'],correct:1,why:'Uninterruptible waits can delay signal response; cause and permanence require investigation.',probe:'Observe duration, wait channel/stack, relevant kernel resource and next-state transition.'}
];
const modes:[Mode,string,typeof BookOpenText][]=[
['guide','Guided reading',BookOpenText],
['state','Task states',Network],
['timeline','CPU timelines',Activity],
['queue','Scheduling explorer',Activity],
['threads','Thread inspector',Network],
['diagnosis','Diagnostic workbench',ClipboardList],
['evidence','Lab evidence',TerminalSquare],
['quiz','Mastery cases',ShieldCheck],
['source','Full manuscript',FileText]
];

export default function Lesson113({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('guide');
 const [taskState,setTaskState]=useState<State>('R');
 const [profile,setProfile]=useState<Profile>('cpu');
 const [runnable,setRunnable]=useState(3);
 const [cores,setCores]=useState(1);
 const [selectedTid,setSelectedTid]=useState(471);
 const [selectedCase,setSelectedCase]=useState(0);
 const [choice,setChoice]=useState<number|null>(null);
 const [selectedObservation,setSelectedObservation]=useState('cpu');
 const [selectedCode,setSelectedCode]=useState(0);
 const [showEvidence,setShowEvidence]=useState(false);
 const current=useRef('lesson113-section-0');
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
   frame=0;let value=sections[0].id;
   for(const section of sections){const element=document.getElementById(section.id);if(element&&element.getBoundingClientRect().top<=185)value=section.id;}
   if(current.current!==value){current.current=value;onSectionVisible?.(value);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,onSectionVisible]);
 const state=stateCases.find(s=>s.id===taskState)!;
 const timeline=profiles[profile];
 const observation=observed.find(s=>s.id===selectedObservation)!;
 const question=cases[selectedCase];
 const threads=[{tid:469,state:'S',name:'Leader waiting for workers',cpu:'Not separately recorded',evidence:'ps Sl, /proc S'},
 {tid:471,state:'R',name:'CPU busy worker',cpu:'419.34 / 420 ms',evidence:'ps Rl, /proc R'},
 {tid:472,state:'S',name:'Timer sleeper',cpu:'0.03 / 520.11 ms',evidence:'ps Sl, /proc S'},
 {tid:473,state:'S',name:'Pipe reader',cpu:'0.02 / 310.12 ms',evidence:'ps Sl, /proc S'}];
 const thread=threads.find(x=>x.tid===selectedTid)!;
 return <div className="l111 l113">
  <header className="l111-header l113-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.3 · FULL DEPTH · ACADEMY V0.7</div>
   <h1>Runnable, sleeping & blocked: <em>CPU time versus latency</em></h1>
   <p>Why can a low-CPU process still contribute to a slow request? Reconstruct Linux execution states, CPU clocks, runnable contention, event waiting and defensible incident evidence.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length} continuous sections</span><span><CheckCircle2 size={16}/> Bounded Linux lab executed</span><span><TriangleAlert size={16}/> PetClinic runtime unverified</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.3 learning modes">{modes.map(([id,label,Icon])=><button key={id} aria-pressed={mode===id} className={mode===id?'active':''} onClick={()=>setMode(id)}><Icon size={16}/>{label}</button>)}</div>
  </header>
  {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.3 continuous reader">
   <div className="l111-reading-intro"><span className="l111-reading-label">AUTHORITATIVE · UNABRIDGED · EVIDENCE-CLASSIFIED</span><h2>Distinguish executing from waiting.</h2><p>All {sections.length-1} numbered sections follow one continuous reading path. Use the expandable left navigation to jump between concepts, real lab findings, diagnosis and mastery.</p><div className="l111-reading-track"><span>Task states</span><span>CPU and clocks</span><span>Scheduler and waiting</span><span>Evidence</span><span>Production diagnosis</span></div></div>
   {sections.map((section,index)=>{
    const body=index===0?section.markdown:section.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
    const kind=index===0?'Orientation':index<=6?'Task states':index<=12?'CPU and scheduling':index<=17?'Instrumentation':index<=19?'PetClinic and safety':index<=23?'Verified lab':index<=26?'Mastery':'Handoff';
    return <section key={section.id} id={section.id} className={'l111-document-section l111-essay-section '+(index===0?'l111-orientation':'')} aria-label={section.title}>
     {index>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(section.number).padStart(2,'0')}</span><div><span className="l111-essay-kind">{kind} · Part 1.1.3</span><h2>{section.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
     <StudyMarkdown content={body} className="l111-markdown"/>
     {index<sections.length-1&&<div className="l111-section-divider"><span>{String(index+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
    </section>;
   })}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>All sections preserved.</strong><p>Reading completion does not certify mastery; reproduce the experiment and defend your diagnostic model independently.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">SINGLE AUTHORITATIVE SOURCE</span><h2>Entire Part 1.1.3 manuscript</h2></div><span>{manuscript.split('\n').length} source lines</span></div><StudyMarkdown content={manuscript}/></section>}
  {mode==='state'&&<section className="l111-mode-content l113-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">CONCEPTUAL MODEL · NOT THE KERNEL IMPLEMENTATION</span><h2>Task state and execution transition explorer</h2><p>Select an observable task state. The diagram distinguishes runnable eligibility from actually consuming CPU.</p></div></div>
   <div className="l113-state-diagram">
    <div className="l113-state-flow"><span className="l113-state-box">Waiting (event / timer)</span><span className="l113-flow-arrow">wake →</span><span className="l113-state-box active">Runnable (eligible)</span><span className="l113-flow-arrow">dispatch →</span><span className="l113-state-box">Executing (CPU)</span></div>
    <p>Running tasks may be preempted and become runnable again. Tasks that block become sleeping and wake when their condition is satisfied. \`R\` in \`ps\` can cover both eligible and executing.</p>
   </div>
   <div className="l113-choice-grid" role="group" aria-label="Select Linux task state">{stateCases.map(s=><button key={s.id} aria-pressed={taskState===s.id} onClick={()=>setTaskState(s.id)} className={taskState===s.id?'active':''}><strong>{s.id==='RUNNING'?'CPU':s.id}</strong><span>{s.title}</span></button>)}</div>
   <article className="l113-detail"><span className="l111-kicker">STATE {state.id}</span><h3>{state.title}</h3><p>{state.meaning}</p><dl><div><dt>Typical transition/trigger</dt><dd>{state.trigger}</dd></div><div><dt>Discriminating observation</dt><dd>{state.probe}</dd></div><div><dt>Misconception</dt><dd>{state.trap}</dd></div><div><dt>Example / evidence classification</dt><dd>{state.example}</dd></div></dl></article>
   <div className="l111-caution"><TriangleAlert size={18}/><span>The \`D\` state and stop/zombie states were not induced in the Linux lab. Only safe timer/pipe waits and CPU work were executed.</span></div>
  </section>}
  {mode==='timeline'&&<section className="l111-mode-content l113-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">EXPLANATORY TIMELINE · NOT A KERNEL TRACE</span><h2>Wall-clock time is not CPU time</h2><p>Choose three causal patterns over an illustrative 500 ms interval. Colored intervals are teaching assumptions, not reconstructed from a captured scheduler trace.</p></div></div>
   <div className="l113-switch" role="group" aria-label="Timeline example">{(Object.keys(profiles) as Profile[]).map(id=><button key={id} aria-pressed={id===profile} className={id===profile?'active':''} onClick={()=>setProfile(id)}>{profiles[id].label}</button>)}</div>
   <div className="l113-timeline">
     <div className="l113-time-axis"><span>0 ms</span><span>Elapsed wall time → 500 ms</span></div>
     <div className="l113-time-bar">{timeline.segments.map((segment,i)=><div key={i} className={'l113-time-segment '+segment.kind} style={{width:(segment.ms/500*100)+'%'}} title={segment.kind+' · '+segment.ms+' ms'}>{segment.ms>=60?segment.ms+' ms':''}</div>)}</div>
     <div className="l113-legend"><span><i className="cpu"/>CPU execution</span><span><i className="runnable"/>Runnable but waiting</span><span><i className="event"/>Event/sleep wait</span></div>
     <p>{timeline.summary}</p>
     <div className="l113-observed"><CheckCircle2 size={17}/><span>{timeline.measured} This measured result is independent of the illustrative segment placement.</span></div>
   </div>
   <div className="l113-equation"><strong>Elapsed duration</strong><span>=</span><span>executing + eligible waiting + event waiting + other causal delays</span><small>Conceptual partition for one task; not an automatic accounting identity for a multi-threaded HTTP request.</small></div>
  </section>}
  {mode==='queue'&&<section className="l111-mode-content l113-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">DETERMINISTIC TEACHING SIMULATION</span><h2>Eligible tasks compete for finite CPU capacity</h2><p>Set the number of always-runnable tasks and model CPUs. This deliberately simplified equal-share model is not a Linux CFS/EEVDF trace or policy recommendation.</p></div></div>
   <div className="l113-queue-controls"><label htmlFor="runnable-tasks">Runnable tasks <strong>{runnable}</strong><input id="runnable-tasks" type="range" min="1" max="6" step="1" value={runnable} onChange={e=>setRunnable(Number(e.target.value))}/></label><label htmlFor="cpu-count">Model CPUs <strong>{cores}</strong><input id="cpu-count" type="range" min="1" max="3" step="1" value={cores} onChange={e=>setCores(Number(e.target.value))}/></label></div>
   <div className="l113-queue-cards"><div><small>Continuously eligible</small><strong>{runnable} tasks</strong></div><div><small>Simultaneous execution slots</small><strong>{Math.min(runnable,cores)}</strong></div><div><small>Idealized per-task CPU share</small><strong>{Math.min(100,cores/runnable*100).toFixed(1)}%</strong></div></div>
   <div className="l113-schedule-grid">{Array.from({length:cores},(_,core)=><div key={core}><span>CPU {core+1}</span><div>{Array.from({length:12},(_,slot)=>{
    const task='T'+(slot*cores+core)%runnable;
    return <span key={slot} aria-label={'slot '+slot+' '+task} className={'l113-slice t'+(slot*cores+core)%runnable}>{task}</span>;
   })}</div></div>)}</div>
   <p className="l113-context">Assumptions: all model tasks always runnable, equal weight, no blocking, fixed 12 scheduling opportunities, no cache/NUMA/affinity/quota effects. Real schedulers have richer policies and variable execution opportunities. The captured Linux contention sample is evidence; this grid is not.</p>
   <div className="l113-observed"><CheckCircle2 size={17}/><span>Recorded pinned-core experiment: two workers each ran for ~450 ms wall and received ~225–231 ms CPU with numerous involuntary context switches.</span></div>
  </section>}
  {mode==='threads'&&<section className="l111-mode-content l113-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">ACTUAL C LAB · ONE PROCESS, MULTIPLE NATIVE TIDs</span><h2>Inspect the states hidden by process aggregation</h2><p>Select a thread from a single process PID 469. These identities and sampled state letters were observed in one bounded Linux run.</p></div></div>
   <div className="l113-thread-head"><strong>Process PID/TGID 469</strong><span>four Linux native tasks · task-state snapshots can change</span></div>
   <div className="l113-thread-list" role="group" aria-label="Select observed Linux thread">{threads.map(t=><button key={t.tid} className={selectedTid===t.tid?'active':''} aria-pressed={selectedTid===t.tid} onClick={()=>setSelectedTid(t.tid)}><strong>TID {t.tid}</strong><span className={'l113-state-chip '+t.state}>{t.state}</span><small>{t.name}</small></button>)}</div>
   <article className="l113-detail"><span className="l111-kicker">SOURCE · ps -T AND /proc/&lt;PID&gt;/task/&lt;TID&gt;/status</span><h3>{thread.name}</h3><dl><div><dt>Task</dt><dd>PID 469 · TID {thread.tid} · sampled state {thread.state}</dd></div><div><dt>Thread CPU / wall</dt><dd>{thread.cpu}</dd></div><div><dt>Actual observation</dt><dd>{thread.evidence}</dd></div><div><dt>Limit</dt><dd>This is a standalone C process, not the PetClinic Gateway JVM. Java Thread.getId() must not be assumed equal to Linux TID.</dd></div></dl></article>
  </section>}
  {mode==='diagnosis'&&<section className="l111-mode-content l113-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">RECORDED EVIDENCE · INTERPRETATION WORKBENCH</span><h2>Compare time and context-switch evidence</h2><p>Select a real lab observation. Interpret wall versus CPU ratios and switch deltas before attributing application latency.</p></div></div>
   <div className="l113-observation-grid" role="group" aria-label="Choose recorded Linux observation">{observed.map(x=><button key={x.id} aria-pressed={selectedObservation===x.id} className={selectedObservation===x.id?'active':''} onClick={()=>setSelectedObservation(x.id)}>{x.label}</button>)}</div>
   <div className="l113-metric-grid"><div><small>Elapsed wall-clock</small><strong>{observation.wall.toFixed(2)} ms</strong></div><div><small>Thread CPU execution</small><strong>{observation.cpu.toFixed(2)} ms</strong></div><div><small>Voluntary switches</small><strong>{observation.vol}</strong></div><div><small>Involuntary switches</small><strong>{observation.invol}</strong></div></div>
   <div className="l113-comparison"><span>Wall time</span><div className="l113-ratio"><div style={{width:Math.min(100,observation.cpu/observation.wall*100)+'%'}}/></div><span>CPU {Math.min(100,observation.cpu/observation.wall*100).toFixed(1)}% of elapsed</span></div>
   <div className="l113-detail"><span className="l111-kicker">WHAT THE EVIDENCE SUPPORTS</span><h3>{observation.signal}</h3><p>{observation.caveat}</p><p>A ratio by itself cannot distinguish all off-CPU causes. Capture time-aligned task identity, scheduling counters, event waits and request spans before making a production diagnosis.</p></div>
   <div className="l113-diagnostic-questions"><h3>Required additional production evidence</h3><div><span>1</span>Pin PID/TID, starttime, namespace, measurement window and scope.</div><div><span>2</span>Compare actual CPU deltas with supported run-queue/wchan/pressure signals.</div><div><span>3</span>Locate the work on a specific HTTP request's critical path and downstream spans.</div><div><span>4</span>State a competing explanation and a falsifying safe probe.</div></div>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">REAL OBSERVATIONS, NOT SIMULATED TELEMETRY</span><h2>Reproduce or inspect the bounded Linux laboratory</h2><p>Actual GCC C lab records CPU-bound, sleep, pipe wait, pinned contention, native thread states and two equal-duration analogues.</p></div></div>
   <div className="l111-evidence-cards"><div><CheckCircle2 size={20}/><strong>Observed</strong><p>Wall/CPU clocks, context switches, ps -T and procfs state, per-thread variation.</p></div><div><TriangleAlert size={20}/><strong>Unverified</strong><p>No live PetClinic requests, scheduler trace, deliberate D-state hang, PID 1 or cgroup throttling.</p></div><div><ShieldCheck size={20}/><strong>Safety</strong><p>Disposable processes, single-core affinity on own children, short deadlines, temporary cleanup.</p></div></div>
   <div className="l111-lab-protocol"><h3>Prediction → execution → observation → alternative → verification</h3><div className="l111-protocol-track">{['Predict','Set up','Execute','Observe','Interpret','Disprove','Verify','Conclude'].map((x,i)=><span key={x}><b>{i+1}</b>{x}</span>)}</div></div>
   <div className="l111-code-preview"><div className="l111-code-top"><span><Code2 size={17}/> Reproducible source</span><div>{[{name:'C lab',value:cSource},{name:'Safe runner',value:runnerSource}].map((x,i)=><button key={x.name} className={i===selectedCode?'active':''} aria-pressed={i===selectedCode} onClick={()=>setSelectedCode(i)}>{x.name}</button>)}</div></div><pre><code>{selectedCode===0?cSource:runnerSource}</code></pre></div>
   <button className="l111-evidence-toggle" aria-expanded={showEvidence} onClick={()=>setShowEvidence(x=>!x)}><FileText size={17}/>{showEvidence?'Hide':'Show'} complete actual Linux evidence <ChevronRight size={15}/></button>
   {showEvidence&&<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-3/EXECUTION_EVIDENCE_V1.md"/>}
  </section>}
  {mode==='quiz'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">SENIOR/STAFF MECHANISM ASSESSMENT</span><h2>Diagnose latency without guessing from CPU charts</h2><p>For every case, defend which observation would falsify your explanation. The assessment does not certify mastery.</p></div><span>CASE {selectedCase+1} / {cases.length}</span></div>
   <div className="l111-question"><h3>{question.q}</h3><div className="l111-answers">{question.answers.map((a,i)=><button key={a} className={choice===i?'active':''} aria-pressed={choice===i} onClick={()=>setChoice(i)}><b>{String.fromCharCode(65+i)}</b>{a}</button>)}</div>
    {choice!==null&&<div className={'l111-feedback '+(choice===question.correct?'correct':'incorrect')}><strong>{choice===question.correct?'Supported causal inference':'Reconsider the missing evidence'}</strong><p>{question.why}</p><p><b>Next probe:</b> {question.probe}</p></div>}
    <div className="l111-buttons"><button disabled={!selectedCase} onClick={()=>{setSelectedCase(x=>x-1);setChoice(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={selectedCase===cases.length-1} onClick={()=>{setSelectedCase(x=>x+1);setChoice(null);}}>Next <ArrowRight size={16}/></button></div>
   </div>
   <div className="l111-staff"><ClipboardList size={20}/><div><strong>Staff-level extension</strong><p>Give an incident commander a 45-second summary and a platform engineer a five-minute mechanistic explanation including uncertainties, safe observation interval and reversible next action.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic <code>e8b747ab</code> unchanged · next Part 1.1.4 · signal and exit outcomes</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Read complete manuscript <BookOpenText size={15}/></button></footer>
 </div>;
}
