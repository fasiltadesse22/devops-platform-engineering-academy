import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpenText,CheckCircle2,ClipboardList,FileText,GitBranch,RotateCcw,ShieldCheck,TriangleAlert} from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson117Manuscript as manuscript,lesson117Sections as sections} from '../lesson117Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-7/EXECUTION_EVIDENCE_V1.md?raw';
import lab from '../../labs/1.1.7/run-local.sh?raw';
import server from '../../labs/1.1.7/toy_server.py?raw';
import './lesson117.css';

type Mode='reading'|'timeline'|'drain'|'evidence'|'assessment'|'source';
const modes:[Mode,string][]=[['reading','Guided reading'],['timeline','Startup timeline'],['drain','Shutdown contract'],['evidence','Lab & evidence'],['assessment','Diagnosis lab'],['source','Full manuscript']];
type Milestone='process'|'socket'|'health'|'discovery'|'route';
const milestones:{id:Milestone;label:string;time:number;fact:string;notProof:string}[]=[
 {id:'process',label:'PID exists',time:80,fact:'A specific instance is running at the sample.',notProof:'No listening socket, health response or request routing is established.'},
 {id:'socket',label:'TCP listener',time:220,fact:'A socket accepts a connection on the tested interface and port.',notProof:'Spring initialization or Gateway route resolution may still be incomplete.'},
 {id:'health',label:'Health 200',time:560,fact:'The configured health endpoint reports 200 for this probe.',notProof:'The required Customers route may still be unavailable.'},
 {id:'discovery',label:'Eureka converges',time:710,fact:'A discovered route can plausibly become available in this scenario.',notProof:'Discovery existence is not evidence of a completed Gateway request.'},
 {id:'route',label:'Gateway transaction',time:900,fact:'A representative request returned the stipulated response at this instant.',notProof:'This one observation does not guarantee future availability or graceful drain.'}
];
const questions=[
 {q:'A new JVM PID exists, but Gateway GET /api/customer/owners returns 503. Which claim is justified?',options:['Customer API has recovered','The process is alive, but routing readiness is not proved','Eureka must be down'],correct:1,why:'A process observation and a route-level result belong to different evidence layers; inspect Config, discovery and Customers.'},
 {q:'An actuator endpoint is 200 while a critical Gateway route returns 503. What should the readiness contract include?',options:['A representative route or explicitly limited capability predicate','Only the OS PID','A shorter restart delay'],correct:0,why:'The success predicate must match the intended customer operation and document its coverage and latency.'},
 {q:'SIGTERM was sent to a process while one request ran. What remains unproven?',options:['TERM was requested','The accepted request finished and no new requests entered','The target was identified'],correct:1,why:'Need admission closure, in-flight completion and process-exit observations.'},
 {q:'A dependency goes down while the service PID stays alive. Why not automatically restart the service?',options:['Restarts may amplify a shared outage without repairing the external dependency','A PID cannot be live while unready','Every health probe is a liveness probe'],correct:0,why:'A local process may recover when the dependency returns; distinguish live from ready.'},
 {q:'Compose depends_on orders container creation. Which conclusion is invalid?',options:['Some ordering configuration exists','Every downstream transaction stays healthy forever','Health checks may be configured separately'],correct:1,why:'Start ordering never implies permanent business availability.'},
 {q:'After a restart, /health becomes 200. What evidence verifies customer recovery?',options:['A new PID alone','A successful representative Gateway transaction tied to the new instance','A green screenshot'],correct:1,why:'A bounded end-to-end route response supplies evidence about the capability, not just local startup.'}
];
const drainNames=['Serving','In-flight admitted','Draining','In-flight complete','Exited'];
export default function Lesson117({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('reading');
 const [milestone,setMilestone]=useState<Milestone>('process');
 const [dependency,setDependency]=useState(true);
 const [drain,setDrain]=useState(0);
 const [caseIndex,setCaseIndex]=useState(0);
 const [answer,setAnswer]=useState<number|null>(null);
 const [source,setSource]=useState<'evidence'|'runner'|'server'>('evidence');
 const current=useRef('lesson117-section-0');
 const visible=useCallback((id:string)=>onSectionVisible?.(id),[onSectionVisible]);
 useEffect(()=>{
  if(!sectionRequest?.nonce)return;
  setMode('reading');
  const frame=window.requestAnimationFrame(()=>document.getElementById(sectionRequest.id)?.scrollIntoView({behavior:'smooth',block:'start'}));
  return ()=>window.cancelAnimationFrame(frame);
 },[sectionRequest?.id,sectionRequest?.nonce]);
 useEffect(()=>{
  if(mode!=='reading')return;
  let frame=0;const update=()=>{frame=0;let id=sections[0].id;for(const s of sections){const el=document.getElementById(s.id);if(el&&el.getBoundingClientRect().top<=185)id=s.id;}
   if(current.current!==id){current.current=id;visible(id);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,visible]);
 const chosen=milestones.find(m=>m.id===milestone)!;
 const quiz=questions[caseIndex];
 const status=drain<2?'200 if otherwise ready':drain===4?'connection unavailable':'503 · new work rejected';
 return <div className="l111 l117">
  <header className="l111-header l117-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.7 · ACADEMY V0.11 · COMPLETE MANUSCRIPT</div>
   <h1>Startup readiness, crash loops &amp; <em>graceful shutdown</em></h1>
   <p>Separate PID liveness, HTTP readiness and real Gateway usefulness. Trace dependency convergence, controlled restart and an in-flight request through the shutdown boundary.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length-1} deep sections</span><span><CheckCircle2 size={16}/> Isolated localhost lab</span><span><TriangleAlert size={16}/> PetClinic drain unverified</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.7 learning modes">{modes.map(([id,title])=><button key={id} aria-pressed={id===mode} className={id===mode?'active':''} onClick={()=>setMode(id)}>{title}</button>)}</div>
  </header>
  {mode==='reading'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.7 complete continuous reading">
   <div className="l111-reading-intro"><span className="l111-reading-label">UNABRIDGED · CAUSAL · EVIDENCE-CLASSIFIED</span><h2>Running is not ready. Restarted is not recovered.</h2><p>The full manuscript is presented continuously. Use the left chapter tree to jump to a section without collapsing the text.</p><div className="l111-reading-track"><span>Health contracts</span><span>Dependency timeline</span><span>Crash loops</span><span>Shutdown &amp; drain</span><span>Diagnosis</span></div></div>
   {sections.map((s,i)=>{const body=i===0?s.markdown:s.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');const group=i===0?'Orientation':i<=8?'Boot and readiness':i<=12?'Retry and budgets':i<=18?'Controlled laboratories':i<=22?'Failure analysis':'Staff-level synthesis';
    return <section key={s.id} id={s.id} className={'l111-document-section l111-essay-section '+(i===0?'l111-orientation':'')} aria-label={s.title}>
     {i>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(i).padStart(2,'0')}</span><div><span className="l111-essay-kind">{group} · Part 1.1.7</span><h2>{s.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
     <StudyMarkdown content={body} className="l111-markdown"/>
     {i<sections.length-1&&<div className="l111-section-divider"><span>{String(i+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
    </section>;
   })}
   <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Entire manuscript preserved.</strong><p>Test the local lab, argue against a misleading metric, and specify a falsifiable operational acceptance contract.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">COMPLETE CANONICAL SOURCE</span><h2>Part 1.1.7 manuscript</h2></div><span>{manuscript.split('\n').length} lines</span></div><StudyMarkdown content={manuscript} sourcePath="docs/lessons/cluster-1-1/PART_1_1_7_READINESS_SHUTDOWN_V1.md"/></section>}
  {mode==='timeline'&&<section className="l111-mode-content l117-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">ILLUSTRATIVE STARTUP · NOT MEASURED PETCLINIC TIMES</span><h2>A service has several observable start boundaries</h2><p>Choose the first observed milestone and interrogate exactly what it proves. The time labels are fictional and used only to reason about ordering.</p></div></div>
   <div className="l117-rail" role="group" aria-label="Startup milestones">{milestones.map(m=><button key={m.id} aria-pressed={milestone===m.id} className={milestone===m.id?'active':''} onClick={()=>setMilestone(m.id)}><small>t={m.time} ms</small><strong>{m.label}</strong></button>)}</div>
   <div className="l117-focus"><span className="l111-kicker">OBSERVATION: {chosen.label.toUpperCase()}</span><h3>{chosen.fact}</h3><p><b>Not established:</b> {chosen.notProof}</p></div>
   <label className="l117-toggle"><input type="checkbox" checked={dependency} onChange={e=>setDependency(e.target.checked)}/> Eureka/Customers dependency available in this conceptual scenario</label>
   <div className="l117-capabilities"><div><small>OS process</small><strong>Live {chosen.time>=80?'✓':'?'}</strong></div><div><small>HTTP health</small><strong>{chosen.time>=560?'200 in model':'Not yet observed'}</strong></div><div><small>Gateway → Customers</small><strong>{chosen.time>=900&&dependency?'200 in model':'Unproved / unavailable'}</strong></div></div>
   <p className="l117-warning"><TriangleAlert size={16}/> This visualization illustrates causal boundaries. Actual PetClinic observations must be collected from a bounded JVM runtime and tied to its instance identity and config ref.</p>
  </section>}
  {mode==='drain'&&<section className="l111-mode-content l117-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">TEACHING STATE MACHINE · ACTUAL TOY-LAB EVIDENCE IN OTHER TAB</span><h2>Admission closure must be separate from in-flight completion</h2><p>Advance the request/server sequence. Observe which work may still finish once new work is rejected.</p></div></div>
   <div className="l117-rail" role="group" aria-label="Shutdown stages">{drainNames.map((name,i)=><button key={name} aria-pressed={drain===i} className={i===drain?'active':''} onClick={()=>setDrain(i)}><small>STEP {i+1}</small><strong>{name}</strong></button>)}</div>
   <div className="l117-capabilities"><div><small>New admission</small><strong>{status}</strong></div><div><small>Accepted in-flight request</small><strong>{drain===0?'None':drain<3?'Running':drain===3?'Completed':'Completed before exit'}</strong></div><div><small>Instance</small><strong>{drain===4?'Exited':drain>=2?'Draining':'Serving'}</strong></div></div>
   <div className="l117-focus"><h3>{drain===2?'SIGTERM does not itself prove completion':drain===3?'Accepted work finished before exit':'Separate admission, completion and exit observations'}</h3><p>{drain>=2?'New work must be refused by the application or removed from routing while accepted work completes under a bounded deadline.':'A supervisor can consider the process live even while useful application work is still initializing.'} This browser state machine creates no real requests.</p></div>
   <div className="l117-actions"><button disabled={drain===4} onClick={()=>setDrain(s=>Math.min(4,s+1))}>Next transition <ArrowRight size={15}/></button><button onClick={()=>setDrain(0)}><RotateCcw size={15}/> Reset</button></div>
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content l117-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">LIVE TOY HTTP TESTS ≠ REAL PETCLINIC JVM TESTS</span><h2>Reproduce actual local readiness and graceful drain observations</h2><p>Default CI starts only an ephemeral loopback Python server under its own process ownership. PetClinic Gateway shutdown has not been independently verified here.</p></div></div>
   <div className="l117-focus"><ShieldCheck size={17}/><h3>Evidence boundaries and safety</h3><p>Predicted versus observed outcomes are recorded separately. The parent supervises its own disposable child and enforces a finite cleanup deadline; no systemd, Docker, cloud or shared JVM services are touched.</p></div>
   <div className="l117-actions"><button aria-pressed={source==='evidence'} onClick={()=>setSource('evidence')}>Evidence record</button><button aria-pressed={source==='runner'} onClick={()=>setSource('runner')}>Lab runner</button><button aria-pressed={source==='server'} onClick={()=>setSource('server')}>HTTP helper source</button></div>
   {source==='evidence'?<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-7/EXECUTION_EVIDENCE_V1.md"/>:<pre className="l117-code"><code>{source==='runner'?lab:server}</code></pre>}
  </section>}
  {mode==='assessment'&&<section className="l111-mode-content l117-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">STAFF-LEVEL DIFFERENTIAL DIAGNOSIS</span><h2>What does the observation prove?</h2><p>Answer, explain your counterexample, then name a falsifying probe.</p></div><span>CASE {caseIndex+1}/{questions.length}</span></div>
   <div className="l111-question"><h3>{quiz.q}</h3><div className="l111-answers">{quiz.options.map((a,i)=><button key={a} aria-pressed={answer===i} className={answer===i?'active':''} onClick={()=>setAnswer(i)}><b>{String.fromCharCode(65+i)}</b>{a}</button>)}</div>
    {answer!==null&&<div className={'l111-feedback '+(answer===quiz.correct?'correct':'incorrect')}><strong>{answer===quiz.correct?'Mechanistically supported':'Unsupported inference'}</strong><p>{quiz.why}</p></div>}
    <div className="l111-buttons"><button disabled={caseIndex===0} onClick={()=>{setCaseIndex(i=>i-1);setAnswer(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={caseIndex===questions.length-1} onClick={()=>{setCaseIndex(i=>i+1);setAnswer(null);}}>Next <ArrowRight size={16}/></button></div>
   </div>
   <div className="l111-staff"><ClipboardList size={20}/><div><strong>Independent architecture exercise</strong><p>Define the Gateway's startup and drain contract with a measurable route predicate, external configuration revision, request deadline, bounded stop window and evidence of rejected new work.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic fork unchanged · next Part 1.1.8 file descriptor ownership</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Complete manuscript <FileText size={16}/></button></footer>
 </div>;
}
