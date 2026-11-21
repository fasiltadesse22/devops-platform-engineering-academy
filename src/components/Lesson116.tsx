import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpenText,CheckCircle2,ClipboardList,FileText,GitBranch,RotateCcw,ShieldCheck,TerminalSquare,TriangleAlert} from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson116Manuscript as manuscript,lesson116Sections as sections} from '../lesson116Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-6/EXECUTION_EVIDENCE_V1.md?raw';
import runner from '../../labs/1.1.6/run-local.sh?raw';
import worker from '../../labs/1.1.6/lab_worker.py?raw';
import './lesson116.css';

type Mode='guide'|'ordering'|'restarts'|'evidence'|'assessment'|'source';
const tabs:[Mode,string][]=[['guide','Guided reading'],['ordering','Dependency graph'],['restarts','Restart policy'],['evidence','Evidence & source'],['assessment','Incident cases'],['source','Complete manuscript']];
type Policy='no'|'on-failure'|'always';
const cases=[
 {q:'Gateway defines After=eureka.service, and Eureka was never started. What is established?',options:['Eureka must start automatically','Only ordering of concurrent jobs is requested','Gateway is application-ready'],correct:1,why:'After= is an ordering edge, not a pulling dependency. Inspect Wants/Requires and test readiness independently.'},
 {q:'Type=exec unit start succeeds but /actuator/health is unreachable. What is proved?',options:['systemd ran the configured executable, not HTTP readiness','Eureka is healthy','The JVM must have received SIGKILL'],correct:0,why:'Exec success establishes a process launch boundary; Spring initialization and dependency convergence are separate.'},
 {q:'A service exits status 7 repeatedly with Restart=on-failure and hits StartLimitBurst. Which remedy is sufficient?',options:['reset-failed alone','Disable all limits','Diagnose and fix exit cause, then reset/restart under controlled conditions'],correct:2,why:'Clearing counters cannot repair a permanent launch/configuration defect.'},
 {q:'A container without systemd returns Failed to connect to bus for systemctl. What is defensible?',options:['The application is broken','Manager absence is an environment constraint','Java cannot run in a container'],correct:1,why:'Manager availability and application execution are separate questions.'},
 {q:'An old PID disappears and a new PID appears. What is not yet proved?',options:['The PID changed','The application is now serving healthy requests','The manager may be supervising a process'],correct:1,why:'Restart/liveness evidence must be paired with application-level health and a causal journal trace.'},
 {q:'A nonzero JVM exit follows a wrong WorkingDirectory. Which evidence should come first?',options:['Check systemd execution-stage status, effective unit and journal','Add Retry to every API call','Deploy Kubernetes'],correct:0,why:'A CHDIR error can occur before Java executes; inspect manager evidence before changing application code.'}
];
export default function Lesson116({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('guide');
 const [pull,setPull]=useState<'none'|'wants'|'requires'>('none');
 const [order,setOrder]=useState(false);
 const [ready,setReady]=useState(false);
 const [policy,setPolicy]=useState<Policy>('on-failure');
 const [exit,setExit]=useState<0|7>(7);
 const [burst,setBurst]=useState(3);
 const [attempts,setAttempts]=useState(1);
 const [source,setSource]=useState<'evidence'|'runner'|'worker'>('evidence');
 const [caseIndex,setCaseIndex]=useState(0);
 const [answer,setAnswer]=useState<number|null>(null);
 const visible=useCallback((id:string)=>onSectionVisible?.(id),[onSectionVisible]);
 const current=useRef('lesson116-section-0');
 useEffect(()=>{
  if(!sectionRequest?.nonce)return;
  setMode('guide');
  const frame=window.requestAnimationFrame(()=>document.getElementById(sectionRequest.id)?.scrollIntoView({behavior:'smooth',block:'start'}));
  return ()=>window.cancelAnimationFrame(frame);
 },[sectionRequest?.id,sectionRequest?.nonce]);
 useEffect(()=>{
  if(mode!=='guide')return;
  let frame=0;const update=()=>{
   frame=0;let id=sections[0].id;
   for(const s of sections){const el=document.getElementById(s.id);if(el&&el.getBoundingClientRect().top<=185)id=s.id;}
   if(current.current!==id){current.current=id;visible(id);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,visible]);
 const retry=policy==='always'||(policy==='on-failure'&&exit===7);
 const nextAllowed=retry&&attempts<burst;
 const quiz=cases[caseIndex];
 return <div className="l111 l116">
  <header className="l111-header l116-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.6 · CLUSTER 1.1 · COMPLETE MANUSCRIPT</div>
   <h1>systemd supervision, units &amp; <em>restart semantics</em></h1>
   <p>Who owns a service lifecycle? Separate start jobs, process identity, dependency ordering, failure-triggered restarts, rate limiting and real application readiness.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length-1} substantial sections</span><span><CheckCircle2 size={16}/> Offline lab validation</span><span><TriangleAlert size={16}/> Live systemd experiment not yet verified</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.6 learning modes">{tabs.map(([id,label])=><button key={id} className={mode===id?'active':''} aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div>
  </header>
  {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.6 complete continuous reading">
   <div className="l111-reading-intro"><span className="l111-reading-label">UNABRIDGED · EVIDENCE-CLASSIFIED · CONTINUOUS</span><h2>A running process is not a healthy service.</h2><p>All {sections.length-1} numbered sections are presented continuously. Use Chapter C02 → Part 1.1.6 → section links in the left navigation.</p><div className="l111-reading-track"><span>Unit state</span><span>Dependencies</span><span>Restart limits</span><span>Diagnostics</span><span>Staff decisions</span></div></div>
   {sections.map((s,i)=>{const body=i===0?s.markdown:s.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');const group=i===0?'Orientation':i<=8?'Manager and execution':i<=14?'Restart and evidence':i<=21?'Architecture and labs':'Diagnosis and mastery';return <section key={s.id} id={s.id} className={'l111-document-section l111-essay-section '+(i===0?'l111-orientation':'')} aria-label={s.title}>
    {i>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(i).padStart(2,'0')}</span><div><span className="l111-essay-kind">{group} · Part 1.1.6</span><h2>{s.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
    <StudyMarkdown content={body} className="l111-markdown"/>
    {i<sections.length-1&&<div className="l111-section-divider"><span>{String(i+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
   </section>;})}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Entire manuscript preserved.</strong><p>A manuscript and passing CI do not certify independent mastery. Predict, reproduce in a permitted environment, and defend your interpretation.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">COMPLETE CANONICAL SOURCE</span><h2>Unabridged systemd lesson</h2></div><span>{manuscript.split('\n').length} lines</span></div><StudyMarkdown content={manuscript} sourcePath="docs/lessons/cluster-1-1/PART_1_1_6_SYSTEMD_SUPERVISION_V1.md"/></section>}
  {mode==='ordering'&&<section className="l111-mode-content l116-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">INTERACTIVE TEACHING MODEL — NOT RUNTIME EVIDENCE</span><h2>Ordering does not guarantee readiness</h2><p>Build two independent dimensions of the start transaction: pulling a dependency into the job graph, and ordering the start jobs. Toggle application readiness separately.</p></div></div>
   <div className="l116-control-row"><label>Pull dependency <select aria-label="Dependency relationship" value={pull} onChange={e=>setPull(e.target.value as typeof pull)}><option value="none">No Wants/Requires</option><option value="wants">Wants=discovery.service</option><option value="requires">Requires=discovery.service</option></select></label><label><input type="checkbox" checked={order} onChange={e=>setOrder(e.target.checked)}/> After=discovery.service</label><label><input type="checkbox" checked={ready} onChange={e=>setReady(e.target.checked)}/> Discovery HTTP ready</label></div>
   <div className="l116-flow" aria-label="Dependency and ordering model"><div><small>UPSTREAM UNIT</small><strong>discovery.service</strong><span>{pull==='none'?'Not pulled into transaction by this unit':pull==='wants'?'Weakly requested':'Required in transaction'}</span></div><span className="l116-arrow">→</span><div><small>DEPENDENT UNIT</small><strong>gateway.service</strong><span>{order?'Start ordered after discovery start job':'No start-job ordering edge'}</span></div></div>
   <div className="l116-conclusion"><strong>{order?'Start ordering is configured':'No ordering guarantee is configured'}</strong><p>{pull==='none'?'The dependency might never be started by this request. ':'The dependency is pulled into the job graph. '}{ready?'This separate user-controlled HTTP-ready flag models a successful application health probe.':'Discovery readiness is unknown or false: even an ordered successful start cannot prove usable discovery.'}</p><p><b>Disproof:</b> Inspect the effective Wants/Requires/After properties and independently probe Eureka's real health and Gateway routing. This visualization does not execute systemctl.</p></div>
  </section>}
  {mode==='restarts'&&<section className="l111-mode-content l116-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">ILLUSTRATIVE RESTART MACHINE — NOT JOURNAL DATA</span><h2>Why more starts can mean less recovery</h2><p>Set an exit outcome, restart policy and illustrative start-limit budget. Advance one invocation at a time; real systemd has additional rules and version-specific counters.</p></div></div>
   <div className="l116-control-row"><label>Restart policy<select aria-label="Restart policy" value={policy} onChange={e=>{setPolicy(e.target.value as Policy);setAttempts(1);}}><option value="no">Restart=no</option><option value="on-failure">Restart=on-failure</option><option value="always">Restart=always</option></select></label><label>Exit outcome<select aria-label="Program exit status" value={exit} onChange={e=>{setExit(Number(e.target.value) as 0|7);setAttempts(1);}}><option value="7">exit(7) — failure</option><option value="0">exit(0) — clean</option></select></label><label>StartLimitBurst (illustrative)<select aria-label="Illustrative start limit" value={burst} onChange={e=>{setBurst(Number(e.target.value));setAttempts(1);}}><option value="2">2 starts</option><option value="3">3 starts</option><option value="5">5 starts</option></select></label></div>
   <div className="l116-invocations">{Array.from({length:burst},(_,i)=><div key={i} className={i<attempts?'occurred':''}><small>Invocation {i+1}</small><strong>{i<attempts?'exit '+exit:'Not started'}</strong></div>)}</div>
   <div className="l116-conclusion"><strong>{!retry?'No automatic restart under this selected policy':attempts>=burst?'Illustrative start budget exhausted':'Eligible for a bounded retry'}</strong><p>Starts simulated: {attempts}. {retry?'Systemd can retry subject to its actual rate accounting and stop rules.':'No automatic retry is predicted for this process exit.'} A new PID cannot prove successful HTTP recovery.</p></div>
   <div className="l116-buttons"><button disabled={!nextAllowed} onClick={()=>setAttempts(a=>Math.min(burst,a+1))}>Simulate next start <ArrowRight size={16}/></button><button onClick={()=>setAttempts(1)}><RotateCcw size={16}/> Reset</button></div>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content l116-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">ACTUAL RECORD VS PLANNED USER-SYSTEMD EXPERIMENT</span><h2>Keep source, offline test and live journal distinct</h2><p>The default runner verifies helper and script contracts. Real unit restarts require an explicit opt-in on a disposable Linux VM with a functioning systemd user manager.</p></div></div>
   <div className="l116-conclusion"><ShieldCheck size={18}/><strong>PetClinic JVM and host services untouched</strong><p>No sudo, system service stop, Docker teardown or cloud provisioning. No systemd runtime evidence is claimed until actually captured.</p></div>
   <div className="l116-control-row"><button aria-pressed={source==='evidence'} onClick={()=>setSource('evidence')}>Evidence record</button><button aria-pressed={source==='runner'} onClick={()=>setSource('runner')}>Bounded runner</button><button aria-pressed={source==='worker'} onClick={()=>setSource('worker')}>Disposable worker</button></div>
   {source==='evidence'?<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-6/EXECUTION_EVIDENCE_V1.md"/>:<pre className="l116-code"><code>{source==='runner'?runner:worker}</code></pre>}
  </section>}
  {mode==='assessment'&&<section className="l111-mode-content l116-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">STAFF-LEVEL DIFFERENTIAL DIAGNOSIS</span><h2>Which conclusion survives the evidence?</h2><p>Choose a response, then inspect its causal explanation. Answers are practice, not a mastery certificate.</p></div><span>CASE {caseIndex+1}/{cases.length}</span></div>
   <div className="l111-question"><h3>{quiz.q}</h3><div className="l111-answers">{quiz.options.map((item,i)=><button key={item} onClick={()=>setAnswer(i)} aria-pressed={answer===i} className={answer===i?'active':''}><b>{String.fromCharCode(65+i)}</b>{item}</button>)}</div>
    {answer!==null&&<div className={'l111-feedback '+(answer===quiz.correct?'correct':'incorrect')}><strong>{answer===quiz.correct?'Supported answer':'Incorrect inference'}</strong><p>{quiz.why}</p></div>}
    <div className="l111-buttons"><button disabled={caseIndex===0} onClick={()=>{setCaseIndex(i=>i-1);setAnswer(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={caseIndex===cases.length-1} onClick={()=>{setCaseIndex(i=>i+1);setAnswer(null);}}>Next <ArrowRight size={16}/></button></div>
   </div>
   <div className="l111-staff"><ClipboardList size={20}/><div><strong>Independent engineering challenge</strong><p>Specify a safe host unit for a foreground JVM, prove which failure modes trigger restarts, capture live journal evidence, defend a finite backoff budget and demonstrate that service state and HTTP readiness differ.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic unchanged · source-grounded only · next Part 1.1.7 readiness contracts</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Complete manuscript <FileText size={16}/></button></footer>
 </div>;
}
