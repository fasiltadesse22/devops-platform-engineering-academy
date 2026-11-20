import {useCallback,useEffect,useRef,useState} from 'react';
import {Activity,ArrowLeft,ArrowRight,BookOpenText,CheckCircle2,ChevronRight,ClipboardList,Code2,FileText,GitBranch,Network,ShieldCheck,TerminalSquare,TriangleAlert} from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson114Manuscript as manuscript,lesson114Sections as sections} from '../lesson114Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md?raw';
import cSource from '../../labs/1.1.4/signal_lab.c?raw';
import ptySource from '../../labs/1.1.4/pty_sigint.py?raw';
import wrapperSource from '../../labs/1.1.4/launchers.sh?raw';
import runnerSource from '../../labs/1.1.4/run-local.sh?raw';
import './lesson114.css';

type Mode='guide'|'lifecycle'|'targets'|'shutdown'|'decoder'|'masks'|'evidence'|'cases'|'source';
type Signal='TERM'|'INT'|'KILL'|'STOP'|'HUP';
type Disposition='default'|'handled'|'ignored';
type Target='process'|'thread'|'group';
type Scenario='default'|'handled'|'timeout'|'force';
const signals:Record<Signal,{number:string;defaultAction:string;note:string;uncatchable?:boolean}>={
 TERM:{number:'15',defaultAction:'terminate',note:'Catchable termination request. Graceful cleanup requires explicit application/runtime behavior.'},
 INT:{number:'2',defaultAction:'terminate',note:'A terminal may generate SIGINT to its foreground process group; a positive PID targets a process.'},
 KILL:{number:'9',defaultAction:'terminate immediately when task can complete exit',note:'Cannot be caught, ignored, or blocked. No user-space cleanup hooks are executed.',uncatchable:true},
 STOP:{number:'19',defaultAction:'stop execution',note:'Cannot be caught, ignored, or blocked; a stop is not a terminal exit.',uncatchable:true},
 HUP:{number:'1',defaultAction:'terminate',note:'Reload behavior is application-specific convention; the kernel does not guarantee reload.'}
};
const scopes:Record<Target,{label:string;call:string;who:string;warning:string;proof:string}>={
 process:{label:'Process-directed',call:'kill(810, SIGTERM)',who:'One process/thread group with TGID 810; an eligible native thread may handle a catchable process-directed signal.',warning:'Does not automatically signal a descendant child, related session or entire service dependency graph.',proof:'Verify process identity, signal masks and parent-observed exit; sending and exit are separate.'},
 thread:{label:'Native thread-directed',call:'pthread_kill(worker, SIGUSR2)',who:'Only the specified POSIX worker thread is targeted; another worker cannot consume its thread-directed pending signal.',warning:'A fatal default disposition may terminate the entire process, not merely that one thread.',proof:'Thread-targeted pthread_kill + worker sigwait is demonstrated in the isolated lab.'},
 group:{label:'Process-group-directed',call:'kill(-930, SIGINT)',who:'Eligible members of process group PGID 930; a terminal may similarly send Ctrl-C SIGINT to the foreground group.',warning:'A process group is NOT a process subtree. Never send this call to arbitrary real groups.',proof:'Private PTY Ctrl-C experiment verified signal generation to its disposable foreground group.'}
};
const scenarios:Record<Scenario,{label:string;intro:string;steps:{at:string;label:string;kind:'observed'|'inferred'|'forced'}[];outcome:string;boundary:string}>={
 default:{label:'Default SIGTERM',intro:'Illustrative shutdown without a handler. The default disposition terminates; there is no user-space graceful-drain guarantee.',steps:[{at:'0',label:'TERM requested',kind:'inferred'},{at:'1',label:'Kernel delivers TERM',kind:'inferred'},{at:'2',label:'Default terminate action',kind:'forced'},{at:'3',label:'Parent observes signal status',kind:'observed'}],outcome:'WIFSIGNALED / SIGTERM. No application cleanup can be inferred.',boundary:'Actual lab: default signal 15 termination, ~0.32 ms parent-observed wall. Simulation positions are illustrative.'},
 handled:{label:'Handled + completed',intro:'Application handles TERM minimally, normal control code finishes bounded cleanup, then exits normally.',steps:[{at:'0',label:'TERM requested',kind:'inferred'},{at:'1',label:'Handler sets flag',kind:'inferred'},{at:'2',label:'Ordinary code runs cleanup',kind:'observed'},{at:'3',label:'Normal exit, parent wait',kind:'observed'}],outcome:'WIFEXITED / 0. A toy cleanup marker is not proof of durable real-world work.',boundary:'Actual lab: normal exit after handler flag, ~10.52 ms parent-observed wall.'},
 timeout:{label:'Grace deadline exceeded',intro:'Application fails to exit within a configured grace period. A supervisor must decide whether escalation is warranted.',steps:[{at:'0',label:'TERM requested',kind:'inferred'},{at:'1',label:'Target remains alive',kind:'inferred'},{at:'2',label:'Deadline expires',kind:'forced'},{at:'3',label:'Escalate to SIGKILL',kind:'forced'},{at:'4',label:'Parent sees signal 9',kind:'observed'}],outcome:'The elapsed grace deadline does not imply application progress or successful cleanup.',boundary:'Actual lab: ignored TERM, WNOHANG=0 at 160 ms, KILL and signal 9 exit.'},
 force:{label:'Direct SIGKILL',intro:'Forced termination bypasses user-space handler hooks. An uninterruptible kernel wait can delay observable exit.',steps:[{at:'0',label:'KILL generated for owned PID',kind:'forced'},{at:'1',label:'No custom KILL handler possible',kind:'forced'},{at:'2',label:'Kernel termination path',kind:'inferred'},{at:'3',label:'Parent observes signal 9',kind:'observed'}],outcome:'WIFSIGNALED / SIGKILL; not proof that OOM occurred.',boundary:'Actual lab verified KILL for its own disposable child; no D-state wait deliberately induced.'}
};
const outcomes=[
 {id:'exit0',label:'Normal exit 0',raw:'0x0',wifexited:true,code:0,signal:0,shell:'0',meaning:'The child exited normally with code 0.',risk:'It does not prove external effects were committed.'},
 {id:'exit7',label:'Normal exit 7',raw:'0x700',wifexited:true,code:7,signal:0,shell:'7',meaning:'The child voluntarily returned exit code 7.',risk:'Nonzero status is not proof of signal termination.'},
 {id:'term',label:'SIGTERM termination',raw:'0xf',wifexited:false,code:0,signal:15,shell:'143 (common shell convention)',meaning:'The parent observed termination by signal 15.',risk:'Does not prove graceful cleanup or identify the sender.'},
 {id:'kill',label:'SIGKILL termination',raw:'0x9',wifexited:false,code:0,signal:9,shell:'137 (common shell convention)',meaning:'The parent observed termination by signal 9.',risk:'Does not prove OOM or who originated SIGKILL.'},
 {id:'exit137',label:'Explicit exit(137)',raw:'0x8900 (illustrative ABI value)',wifexited:true,code:137,signal:0,shell:'137',meaning:'The program itself exited normally with numeric code 137.',risk:'Same shell number as SIGKILL mapping, different wait-status mechanism. This one is illustrative, not lab-observed.'},
 {id:'stop',label:'Stopped by SIGSTOP',raw:'0x137f',wifexited:false,code:0,signal:19,shell:'not a final exit',meaning:'The parent observed a stop event, not process termination.',risk:'Use WIFSTOPPED, not WIFSIGNALED. Later SIGCONT allows execution to resume.'}
];
const cases=[
 {q:'An operator runs kill(PID,SIGTERM) successfully; the process stays alive for 30 seconds. What is actually proved?',answers:['Successful complete cleanup','Signal generation request was accepted, not delivery or exit','The process is a zombie'],correct:1,why:'The target may block/ignore/handle TERM, remain in cleanup or be stuck in a wait.',probe:'Confirm target PID/starttime, pending/mask disposition, parent wait and shutdown timestamps.'},
 {q:'One JVM reports shell status 137. Which conclusion is defensible?',answers:['The JVM was definitely OOM-killed','An integer 137 was reported; establish whether signal 9 or explicit normal exit produced it','Every Java shutdown hook ran'],correct:1,why:'A shell mapping is not a kernel reason code; OOM, escalation or explicit exit may produce the same integer.',probe:'Inspect supervisor exit reason, kernel/cgroup OOM evidence and parent wait status where available.'},
 {q:'Why is calling printf inside a SIGTERM handler unsafe?',answers:['Signal handlers always execute in the kernel','It may reenter non-async-signal-safe library state while interrupted','It increases process priority'],correct:1,why:'Reentrant library state can deadlock/corrupt; limit handler to safe notification.',probe:'Use a sig_atomic_t flag or a dedicated sigwait thread; cleanup in ordinary control flow.'},
 {q:'A signal is blocked in one TID, unblocked in another. You send kill(TGID,SIGUSR1). What follows?',answers:['It must remain pending until that first TID unblocks','An eligible unblocked TID may handle the process-directed signal','Every thread runs the handler'],correct:1,why:'Process-directed signals can be delivered to any eligible unblocked worker.',probe:'Read per-thread SigBlk and process pending masks; use sigwait policy for determinism.'},
 {q:'A child with SIGSTOP appears in state T. What is the correct interpretation?',answers:['It was reaped and cannot continue','It is stopped, not yet necessarily terminated','SIGKILL executed all cleanup'],correct:1,why:'A stop event and terminal exit have separate wait status categories.',probe:'Use WUNTRACED/WIFSTOPPED, then bounded SIGCONT and terminal wait.'},
 {q:'A SIGTERM handler announces "done" but in-flight HTTP writes fail. What is missing?',answers:['A print establishes durable completion','Request/transaction tracing, admission/drain evidence and downstream results','The sender necessarily used the wrong signal'],correct:1,why:'An observed log line is not proof all work completed.',probe:'Correlate gateway request IDs, close events, downstream spans, deadlines and durable effects.'},
 {q:'A shell wrapper receives SIGTERM; its Java child remains. What is one plausible cause?',answers:['Positive PID signals always target descendants','Wrapper failed to forward the signal or supervise its child correctly','Java processes cannot receive signals'],correct:1,why:'Ancestor relationships do not imply signal broadcast.',probe:'Inspect launcher script, actual PPID/PIDs, signal forwarding and supervisor logs.'},
 {q:'A program reports shell status 143; what can be inferred?',answers:['Guaranteed Spring graceful drain','Could be SIGTERM mapping or explicit exit(143), requiring wait and lifecycle evidence','Always OOM'],correct:1,why:'Shell representation does not establish the root cause or cleanup completion.',probe:'Check wait macros, app shutdown logs and actual in-flight request outcomes.'}
];
const modeOptions:[Mode,string,typeof BookOpenText][]=[
 ['guide','Guided reading',BookOpenText],['lifecycle','Signal lifecycle',Activity],
 ['targets','Targeting scope',Network],['shutdown','Shutdown timeline',Activity],
 ['decoder','Exit decoder',ClipboardList],['masks','Masks & pending',ShieldCheck],
 ['evidence','Actual evidence',TerminalSquare],['cases','Incident assessment',ClipboardList],['source','Full manuscript',FileText]
];
const code=[{label:'C signal experiments',content:cSource},{label:'Runner',content:runnerSource},{label:'Private terminal Ctrl-C',content:ptySource},{label:'Shell launchers',content:wrapperSource}];

export default function Lesson114({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}) {
 const [mode,setMode]=useState<Mode>('guide');
 const [signal,setSignal]=useState<Signal>('TERM');
 const [disposition,setDisposition]=useState<Disposition>('default');
 const [blocked,setBlocked]=useState(false);
 const [target,setTarget]=useState<Target>('process');
 const [scenario,setScenario]=useState<Scenario>('handled');
 const [outcome,setOutcome]=useState('term');
 const [pendingCount,setPendingCount]=useState(1);
 const [release,setRelease]=useState(false);
 const [codeIndex,setCodeIndex]=useState(0);
 const [showEvidence,setShowEvidence]=useState(false);
 const [caseIndex,setCaseIndex]=useState(0);
 const [choice,setChoice]=useState<number|null>(null);
 const seen=useRef('lesson114-section-0');
 const visible=useCallback((id:string)=>{onSectionVisible?.(id);},[onSectionVisible]);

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
   for(const s of sections){const element=document.getElementById(s.id);if(element&&element.getBoundingClientRect().top<=185)current=s.id;}
   if(seen.current!==current){seen.current=current;visible(current);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,visible]);
 const signalData=signals[signal];
 const handled=disposition==='handled'&&!signalData.uncatchable;
 const ignored=disposition==='ignored'&&!signalData.uncatchable;
 const isPending=blocked&&!signalData.uncatchable&&!ignored;
 const result=signalData.uncatchable?signal==='STOP'?'Default STOP: task stops; it has not exited.':'KILL: uncatchable termination, no user-space handler or shutdown hooks.'
  :ignored?'Ignored disposition: no handler or default termination action.'
  :isPending?'Blocked signal remains pending until an eligible thread can accept/deliver it.'
  :handled?'Handler may run on an eligible thread; completing cleanup is additional application behavior.'
  :signal==='TERM'?'Default SIGTERM: signal termination; no automatic graceful drain.':signalData.defaultAction+'.';
 const selectedOutcome=outcomes.find(o=>o.id===outcome)!;
 const selectedCase=cases[caseIndex];
 const maskLabel=release?'Unblocked / accepted':'Blocked in all model threads';
 return <div className="l111 l114">
  <header className="l111-header l114-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.4 · ACADEMY V0.8 · COMPLETE MANUSCRIPT</div>
   <h1>Signals, termination & <em>observable exit outcomes</em></h1>
   <p>A shutdown request is not an exit. Learn exactly how Linux targets, blocks, delivers and handles signals—and how to prove normal, forced, delayed or stopped outcomes without guessing.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length} continuous sections</span><span><CheckCircle2 size={16}/> 7 bounded Linux experiments</span><span><TriangleAlert size={16}/> Gateway not runtime tested</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.4 lesson modes">{modeOptions.map(([id,label,Icon])=><button key={id} aria-pressed={mode===id} className={mode===id?'active':''} onClick={()=>setMode(id)}><Icon size={16}/>{label}</button>)}</div>
  </header>
  {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.4 continuous reader">
   <div className="l111-reading-intro"><span className="l111-reading-label">EVIDENCE-CLASSIFIED · FULL TECHNICAL MANUSCRIPT</span><h2>Trace every step from request to exit.</h2><p>{sections.length-1} numbered sections and one orientation appear as a continuous document. Use the expandable sidebar to navigate without losing the narrative.</p><div className="l111-reading-track"><span>Signal semantics</span><span>Targeting & masks</span><span>Handlers & shutdown</span><span>Real Linux evidence</span><span>Incident mastery</span></div></div>
   {sections.map((section,index)=>{
    const body=index===0?section.markdown:section.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
    const kind=index===0?'Orientation':index<=6?'Signal foundations':index<=11?'Targeting and handlers':index<=18?'Wait and exit semantics':index<=22?'PetClinic and evidence':index<=26?'Verified Linux experiments':'Staff mastery';
    return <section key={section.id} id={section.id} className={'l111-document-section l111-essay-section '+(index===0?'l111-orientation':'')} aria-label={section.title}>
      {index>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(section.number).padStart(2,'0')}</span><div><span className="l111-essay-kind">{kind} · Part 1.1.4</span><h2>{section.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
      <StudyMarkdown content={body} className="l111-markdown"/>
      {index<sections.length-1&&<div className="l111-section-divider"><span>{String(index+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
    </section>;
   })}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Manuscript complete.</strong><p>The experiments are reproducible; independent mastery still requires repeating the analysis and defending competing hypotheses.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">SINGLE AUTHORITATIVE SOURCE</span><h2>Entire Part 1.1.4 manuscript</h2></div><span>{manuscript.split('\n').length} source lines</span></div><StudyMarkdown content={manuscript}/></section>}
  {mode==='lifecycle'&&<section className="l111-mode-content l114-workbench">
    <div className="l111-subhead"><div><span className="l111-kicker">INTERACTIVE CONCEPTUAL SIGNAL MODEL · NOT A LIVE KERNEL</span><h2>Generation, delivery and disposition are different events</h2><p>Choose a signal, its disposition and whether it is blocked. Observe the resulting eligible actions; the real kernel has additional synchronization and delivery rules.</p></div></div>
    <div className="l114-controls"><label>Signal<select aria-label="Signal" value={signal} onChange={e=>{setSignal(e.target.value as Signal);setBlocked(false);setDisposition('default');}}>{(Object.keys(signals) as Signal[]).map(x=><option key={x} value={x}>SIG{x}</option>)}</select></label><label>Disposition<select aria-label="Disposition" value={disposition} disabled={signalData.uncatchable} onChange={e=>setDisposition(e.target.value as Disposition)}><option value="default">Default action</option><option value="handled">Custom handler</option><option value="ignored">Ignore</option></select></label><label className="l114-checkbox"><input type="checkbox" checked={blocked} disabled={signalData.uncatchable} onChange={e=>setBlocked(e.target.checked)}/> Block in model receiver</label></div>
    <div className="l114-lifecycle-track"><span><small>01</small>Generate<br/><strong>SIG{signal}</strong></span><ChevronRight size={19}/><span><small>02</small>Target<br/><strong>Process / thread</strong></span><ChevronRight size={19}/><span className={isPending?'pending':''}><small>03</small>Mask & pending<br/><strong>{isPending?'Pending':ignored?'Ignored':'Eligible'}</strong></span><ChevronRight size={19}/><span className={signalData.uncatchable?'danger':''}><small>04</small>Action<br/><strong>{signalData.uncatchable?'Uncatchable':isPending?'Wait for unblocking':disposition}</strong></span></div>
    <div className="l114-summary"><span className="l111-kicker">MECHANISM PREDICTION</span><h3>{result}</h3><p>{signalData.note}</p><div><TriangleAlert size={17}/><span>Sender success is not exit evidence. A real outcome requires the target, wait status, timestamps and application observations.</span></div></div>
  </section>}
  {mode==='targets'&&<section className="l111-mode-content l114-workbench">
    <div className="l111-subhead"><div><span className="l111-kicker">SAFE TARGETING MODEL · ALL IDS ARE ILLUSTRATIVE</span><h2>A process is not a thread, a group or a descendant tree</h2><p>Choose an API target and inspect the conceptual delivery scope. No signals are actually sent by this interface.</p></div></div>
    <div className="l114-choice-row" role="group" aria-label="Signal targeting mode">{(Object.keys(scopes) as Target[]).map(id=><button key={id} aria-pressed={target===id} className={target===id?'active':''} onClick={()=>setTarget(id)}>{scopes[id].label}</button>)}</div>
    <div className="l114-target-graph"><div className="l114-group"><span>Process group PGID 930</span><div><div className="l114-process"><strong>Service process · TGID 810</strong><div><span>TID 810</span><span>TID 811</span><span>TID 812</span></div></div><div className={'l114-process '+(target==='group'?'highlight':'')}><strong>Other group member · PID 821</strong><span>Not necessarily a child of PID 810</span></div></div></div><div className="l114-other">Child PID 835 · different group possible · not automatically targeted by positive PID</div></div>
    <div className="l114-summary"><span className="l111-kicker">{scopes[target].call}</span><h3>{scopes[target].who}</h3><p>{scopes[target].proof}</p><div><TriangleAlert size={17}/><span>{scopes[target].warning}</span></div></div>
  </section>}
  {mode==='shutdown'&&<section className="l111-mode-content l114-workbench">
    <div className="l111-subhead"><div><span className="l111-kicker">HYPOTHETICAL TIMELINE + INDEPENDENT VERIFIED LAB FACTS</span><h2>Graceful, default and forced paths are different</h2><p>Compare causal checkpoints. The horizontal positions are for explanation, not captured PetClinic shutdown timings.</p></div></div>
    <div className="l114-choice-row" role="group" aria-label="Shutdown scenario">{(Object.keys(scenarios) as Scenario[]).map(id=><button key={id} aria-pressed={scenario===id} className={scenario===id?'active':''} onClick={()=>setScenario(id)}>{scenarios[id].label}</button>)}</div>
    <p className="l114-intro">{scenarios[scenario].intro}</p><div className="l114-shutdown-timeline">{scenarios[scenario].steps.map((s,i)=><div className={'l114-timeline-step '+s.kind} key={i}><span className="l114-step-time">{s.at}</span><strong>{s.label}</strong><small>{s.kind==='observed'?'observed analogue':s.kind==='forced'?'policy action':'conceptual transition'}</small></div>)}</div>
    <div className="l114-summary"><span className="l111-kicker">WHAT THE OUTCOME PROVES</span><h3>{scenarios[scenario].outcome}</h3><p>{scenarios[scenario].boundary}</p></div>
  </section>}
  {mode==='decoder'&&<section className="l111-mode-content l114-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">WAIT STATUS IS NOT SHELL STATUS</span><h2>Decode what the parent actually observed</h2><p>Choose a real lab outcome or a clearly labeled illustrative normal exit(137). Same shell-visible number can come from different mechanisms.</p></div></div>
   <div className="l114-choice-row" role="group" aria-label="Wait status example">{outcomes.map(x=><button key={x.id} aria-pressed={outcome===x.id} className={outcome===x.id?'active':''} onClick={()=>setOutcome(x.id)}>{x.label}</button>)}</div>
   <div className="l114-status-grid"><div><small>Kernel wait status</small><strong>{selectedOutcome.raw}</strong></div><div><small>WIFEXITED</small><strong>{selectedOutcome.wifexited?'true':'false'}</strong></div><div><small>{selectedOutcome.id==='stop'?'WIFSTOPPED':selectedOutcome.wifexited?'WEXITSTATUS':'WTERMSIG'}</small><strong>{selectedOutcome.wifexited?selectedOutcome.code:selectedOutcome.signal}</strong></div><div><small>Shell reporting</small><strong>{selectedOutcome.shell}</strong></div></div>
   <div className="l114-summary"><span className="l111-kicker">INTERPRETATION</span><h3>{selectedOutcome.meaning}</h3><p>{selectedOutcome.risk}</p><div><TriangleAlert size={17}/><span>Do not infer OOM, sender identity, completed cleanup or durable writes from an exit integer alone.</span></div></div>
  </section>}
  {mode==='masks'&&<section className="l111-mode-content l114-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">STANDARD SIGNALS COALESCE · ALL MODEL THREADS BLOCKED</span><h2>Pending is not ignored—and acceptance is not automatic</h2><p>Model repeated standard SIGUSR1 generation while all receiver threads block it; then allow synchronous consumption. This is a teaching model rather than a live thread/signal queue.</p></div></div>
   <div className="l114-controls"><label>Number of SIGUSR1 generations <strong>{pendingCount}</strong><input aria-label="Generated SIGUSR1 count" type="range" min="1" max="5" step="1" value={pendingCount} onChange={e=>{setPendingCount(Number(e.target.value));setRelease(false);}}/></label><label className="l114-checkbox"><input type="checkbox" checked={release} onChange={e=>setRelease(e.target.checked)}/> Synchronously accept pending signal</label></div>
   <div className="l114-mask-diagram"><div><small>Generated</small><strong>{pendingCount} × SIGUSR1</strong></div><ArrowRight size={20}/><div><small>{maskLabel}</small><strong>{release?'0 pending after sigwait':'1 standard pending flag'}</strong></div><ArrowRight size={20}/><div><small>Accepted</small><strong>{release?'1 via sigwait':'0 until unblocked'}</strong></div></div>
   <div className="l114-summary"><span className="l111-kicker">OBSERVATION FROM THE LAB</span><h3>process-mask SIGUSR1_pending=1 → sigwait_accepted=10</h3><p>Our real test generated one blocked SIGUSR1 then synchronously accepted it. The multiple-generation coalescing graphic is conceptual, **not a measured multi-send experiment**. A separate worker received SIGUSR2 using pthread_kill + sigwait.</p><div><TriangleAlert size={17}/><span>Blocking a process signal in only one thread does not guarantee it will remain pending if other eligible threads leave it unblocked.</span></div></div>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">ACTUAL DISPOSABLE LINUX RUN · SOURCE AND PROVENANCE</span><h2>Inspect real signal results, not fabricated JVM telemetry</h2><p>C parent/child status, pthread signal acceptance, private PTY Ctrl-C and shell launch identity were executed in an isolated Linux container.</p></div></div>
   <div className="l111-evidence-cards"><div><CheckCircle2 size={20}/><strong>Verified in isolated lab</strong><p>TERM default/handled, INT targeting, KILL escalation, masks, EINTR/restart, wait status, shell exec topology.</p></div><div><TriangleAlert size={20}/><strong>Not verified</strong><p>No real PetClinic shutdown, no in-flight HTTP drain, no D-state kill timing, no OOM origin.</p></div><div><ShieldCheck size={20}/><strong>Bounded execution</strong><p>Known forked children, private PTY, explicit waits, timed modes, temporary cleanup.</p></div></div>
   <div className="l111-lab-protocol"><h3>Evidence sequence</h3><div className="l111-protocol-track">{['Predict','Target','Generate','Observe','Interpret','Challenge','Verify','Decide'].map((x,i)=><span key={x}><b>{i+1}</b>{x}</span>)}</div></div>
   <div className="l111-code-preview"><div className="l111-code-top"><span><Code2 size={17}/> Reproducible source</span><div>{code.map((x,i)=><button key={x.label} aria-pressed={codeIndex===i} className={codeIndex===i?'active':''} onClick={()=>setCodeIndex(i)}>{x.label}</button>)}</div></div><pre><code>{code[codeIndex].content}</code></pre></div>
   <button className="l111-evidence-toggle" aria-expanded={showEvidence} onClick={()=>setShowEvidence(x=>!x)}><FileText size={17}/>{showEvidence?'Hide':'Show'} complete actual experimental evidence <ChevronRight size={15}/></button>
   {showEvidence&&<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md"/>}
  </section>}
  {mode==='cases'&&<section className="l111-mode-content">
   <div className="l111-subhead"><div><span className="l111-kicker">ADVERSARIAL SENIOR / STAFF DIAGNOSIS</span><h2>Prove a shutdown cause, don't guess from an exit code</h2><p>Select an interpretation and inspect the evidence that would discriminate it. This exercise is practice—not certification of independent mastery.</p></div><span>CASE {caseIndex+1}/{cases.length}</span></div>
   <div className="l111-question"><h3>{selectedCase.q}</h3><div className="l111-answers">{selectedCase.answers.map((answer,i)=><button key={answer} aria-pressed={choice===i} className={choice===i?'active':''} onClick={()=>setChoice(i)}><b>{String.fromCharCode(65+i)}</b>{answer}</button>)}</div>
     {choice!==null&&<div className={'l111-feedback '+(choice===selectedCase.correct?'correct':'incorrect')}><strong>{choice===selectedCase.correct?'Supported causal inference':'Missing or unsupported inference'}</strong><p>{selectedCase.why}</p><p><b>Safe discriminating probe:</b> {selectedCase.probe}</p></div>}
     <div className="l111-buttons"><button disabled={caseIndex===0} onClick={()=>{setCaseIndex(x=>x-1);setChoice(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={caseIndex===cases.length-1} onClick={()=>{setCaseIndex(x=>x+1);setChoice(null);}}>Next <ArrowRight size={16}/></button></div>
   </div><div className="l111-staff"><ClipboardList size={20}/><div><strong>Staff-level extension</strong><p>Give an incident commander a 45-second update distinguishing TERM, KILL, signal status and OOM uncertainty, then propose a bounded Gateway shutdown experiment with source/control-plane provenance.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic source SHA <code>e8b747ab</code> unchanged · Part 1.1.5 remains planned</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Complete manuscript <BookOpenText size={15}/></button></footer>
 </div>;
}
