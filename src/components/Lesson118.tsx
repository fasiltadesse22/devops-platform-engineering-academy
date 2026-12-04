import {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpenText,CheckCircle2,ClipboardList,FileText,GitBranch,RotateCcw,ShieldCheck,TriangleAlert} from 'lucide-react';
import StudyMarkdown from './StudyMarkdown';
import {lesson118Manuscript as manuscript,lesson118Sections as sections} from '../lesson118Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md?raw';
import runner from '../../labs/1.1.8/run-local.sh?raw';
import lab from '../../labs/1.1.8/fd_lab.py?raw';
import './lesson118.css';

type Mode='reading'|'graph'|'inheritance'|'objects'|'evidence'|'assessment'|'source';
const modes:[Mode,string][]=[
 ['reading','Guided reading'],['graph','FD ownership graph'],['inheritance','Fork / exec explorer'],
 ['objects','Pipes & sockets'],['evidence','Lab & evidence'],['assessment','Incident diagnosis'],['source','Full manuscript']
];
const stages=[
 {label:'open file A',offsetX:0,offsetY:null,showA:true,showB:false,showC:false,
  note:'One open call creates a new open-file description X. FD 3 points to X, which points to file inode I.'},
 {label:'dup(A) → FD 8',offsetX:0,offsetY:null,showA:true,showB:true,showC:false,
  note:'FD 8 is a new table entry pointing to the same description X; it does not create a new file position.'},
 {label:'read 2 via FD 3',offsetX:2,offsetY:null,showA:true,showB:true,showC:false,
  note:'Reading AB through FD 3 advances X to position 2. FD 8 sees the same position.'},
 {label:'read 2 via FD 8',offsetX:4,offsetY:null,showA:true,showB:true,showC:false,
  note:'Reading CD through FD 8 advances X to position 4. The shared description explains the coupling.'},
 {label:'open file C separately',offsetX:4,offsetY:0,showA:true,showB:true,showC:true,
  note:'Another open of the same inode creates description Y, independent offset 0. Same inode is not same description.'},
 {label:'close FD 3; read via 8',offsetX:6,offsetY:0,showA:false,showB:true,showC:true,
  note:'FD 3 is closed. FD 8 still references description X and can read EF; description Y remains at position 0.'}
] as const;
type Boundary='fork'|'exec';
const cases=[
 {q:'Two processes each have FD 7. What does that establish?',answers:['They share the same socket','Only that each uses numeric table entry 7','They must share a file offset'],correct:1,
  why:'FD numbers are scoped to a process table. Correlate PID, starttime, target, inheritance and kernel object.'},
 {q:'Two independently opened FDs show the same regular-file inode. Are their offsets necessarily shared?',answers:['No; each open generally creates its own description','Yes; same inode guarantees shared offset','Only if lsof is installed'],correct:0,
  why:'File identity and open-file-description identity are different. dup/fork share descriptions; distinct open calls do not.'},
 {q:'A descriptor has FD_CLOEXEC. After fork, but before exec, does the child still have it?',answers:['No, fork removes CLOEXEC descriptors','Yes; close-on-exec takes effect on successful exec','The parent must restart'],correct:1,
  why:'Fork duplicates the table entry. CLOEXEC is applied during a successful exec image replacement.'},
 {q:'A parent accidentally keeps a pipe write FD open. What can happen when the intended writer exits?',answers:['The reader may not see EOF because another writer remains','The reader always sees EOF immediately','The pipe becomes a socket'],correct:0,
  why:'EOF depends on the lifetime of all writer references and on draining buffered data.'},
 {q:'One TCP listener accepts a client. Does each HTTP request require a new FD?',answers:['Yes, the kernel allocates one FD per HTTP request','No, connections and application request framing are different abstractions','Only when the port is 8080'],correct:1,
  why:'The accepted socket is a connection handle. HTTP keep-alive/multiplexing can reuse it across requests.'},
 {q:'Closing an original FD leaves a dup alias working. What happened?',answers:['The kernel leaked the file permanently','Only the first table entry closed; another description reference remains','The FD became a process ID'],correct:1,
  why:'A close releases one descriptor reference, not automatically every alias or the underlying object.'}
];
export default function Lesson118({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
 const [mode,setMode]=useState<Mode>('reading');
 const [step,setStep]=useState(0);
 const [boundary,setBoundary]=useState<Boundary>('fork');
 const [cloexec,setCloexec]=useState(true);
 const [object,setObject]=useState<'pipe'|'socket'>('pipe');
 const [writerOpen,setWriterOpen]=useState(true);
 const [source,setSource]=useState<'evidence'|'runner'|'lab'>('evidence');
 const [caseIndex,setCaseIndex]=useState(0);
 const [answer,setAnswer]=useState<number|null>(null);
 const current=useRef('lesson118-section-0');
 const visible=useCallback((id:string)=>onSectionVisible?.(id),[onSectionVisible]);
 useEffect(()=>{
  if(!sectionRequest?.nonce)return;
  setMode('reading');
  const frame=window.requestAnimationFrame(()=>document.getElementById(sectionRequest.id)?.scrollIntoView({behavior:'smooth',block:'start'}));
  return ()=>window.cancelAnimationFrame(frame);
 },[sectionRequest?.id,sectionRequest?.nonce]);
 useEffect(()=>{
  if(mode!=='reading')return;
  let frame=0;
  const update=()=>{
   frame=0;let id=sections[0].id;
   for(const section of sections){const element=document.getElementById(section.id);if(element&&element.getBoundingClientRect().top<=185)id=section.id;}
   if(current.current!==id){current.current=id;visible(id);}
  };
  const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  update();window.addEventListener('scroll',onScroll,{passive:true});
  return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame);};
 },[mode,visible]);
 const state=stages[step],question=cases[caseIndex];
 const after=boundary==='fork'||!cloexec;
 return <div className="l111 l118">
  <header className="l111-header l118-header">
   <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.8 · CLUSTER 1.1 · CHAPTER C03</div>
   <h1>File descriptors, shared open files &amp; <em>kernel resource ownership</em></h1>
   <p>Follow a descriptor from a process table to a shared kernel description and a file, pipe or socket. Explore dup, fork, exec and close without mistaking browser models for Linux observations.</p>
   <div className="l111-meta"><span><BookOpenText size={16}/>{sections.length-1} detailed sections</span><span><CheckCircle2 size={16}/> Linux /proc lab</span><span><TriangleAlert size={16}/> PetClinic JVM FDs not measured</span></div>
   <div className="l111-modes" role="group" aria-label="Part 1.1.8 learning modes">{modes.map(([id,title])=><button key={id} aria-pressed={mode===id} className={mode===id?'active':''} onClick={()=>setMode(id)}>{title}</button>)}</div>
  </header>
  {mode==='reading'&&<article className="l111-reading l111-continuous" aria-label="Part 1.1.8 complete continuous reading">
    <div className="l111-reading-intro"><span className="l111-reading-label">UNABRIDGED · KERNEL MECHANISMS · EVIDENCE-CLASSIFIED</span><h2>FD number ≠ open-file description ≠ object.</h2><p>The entire manuscript is available continuously. Navigate from the left C03 chapter tree into any section without losing the complete text.</p><div className="l111-reading-track"><span>Descriptor table</span><span>Shared offset</span><span>Fork / exec</span><span>Pipes &amp; sockets</span><span>Diagnostics</span></div></div>
    {sections.map((section,i)=>{
     const body=i===0?section.markdown:section.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
     const group=i===0?'Orientation':i<=8?'FD identity and sharing':i<=15?'Inheritance and kernel objects':i<=21?'Observability':i<=27?'Engineering experiments':'Mastery and handoff';
     return <section id={section.id} key={section.id} className={'l111-document-section l111-essay-section '+(i===0?'l111-orientation':'')} aria-label={section.title}>
      {i>0?<header className="l111-essay-heading"><span className="l111-essay-number">{String(i).padStart(2,'0')}</span><div><span className="l111-essay-kind">{group} · Part 1.1.8</span><h2>{section.title}</h2></div></header>:<span className="l111-essay-kind">Before you begin</span>}
      <StudyMarkdown content={body} className="l111-markdown"/>
      {i<sections.length-1&&<div className="l111-section-divider"><span>{String(i+1).padStart(2,'0')} / {sections.length-1}</span><span>Continue reading</span></div>}
     </section>;
    })}
    <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>Entire manuscript preserved.</strong><p>Explain the descriptor graph, predict real offsets, and verify at least one mechanism from actual procfs observations before claiming mastery.</p></div></div>
  </article>}
  {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">COMPLETE CANONICAL SOURCE</span><h2>Unabridged Part 1.1.8 manuscript</h2></div><span>{manuscript.split('\n').length} lines</span></div><StudyMarkdown content={manuscript} sourcePath="docs/lessons/cluster-1-1/PART_1_1_8_FD_OWNERSHIP_V1.md"/></section>}
  {mode==='graph'&&<section className="l111-mode-content l118-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">INTERACTIVE CAUSAL MODEL · ILLUSTRATIVE FD NUMBERS</span><h2>One inode. Two descriptions. Three possible table entries.</h2><p>Trace a controlled sequence on a file containing ABCDEFGH. The graph changes its references and shared positions; it does not execute syscalls in the browser.</p></div></div>
   <div className="l118-steps" role="group" aria-label="Descriptor operations">{stages.map((item,i)=><button key={item.label} aria-pressed={step===i} onClick={()=>setStep(i)}><small>0{i+1}</small><strong>{item.label}</strong></button>)}</div>
   <div className="l118-graph" aria-label="Process FD table to kernel object graph">
    <div className="l118-graph-column"><h3>Process A · FD table</h3>
     <div className={'l118-node '+(state.showA?'active':'inactive')}><strong>FD 3</strong><small>{state.showA?'→ description X':'closed · no table entry'}</small></div>
     <div className={'l118-node '+(state.showB?'active':'inactive')}><strong>FD 8</strong><small>{state.showB?'→ description X':'not created yet'}</small></div>
     <div className={'l118-node '+(state.showC?'active':'inactive')}><strong>FD 11</strong><small>{state.showC?'→ description Y':'not created yet'}</small></div>
    </div>
    <div className="l118-graph-column"><h3>Kernel open-file descriptions</h3>
     <div className="l118-node active"><strong>Description X</strong><small>file offset: {state.offsetX}</small><small>referenced by {Number(state.showA)+Number(state.showB)} FD(s)</small></div>
     <div className={'l118-node '+(state.showC?'active':'inactive')}><strong>Description Y</strong><small>{state.offsetY===null?'not created':`file offset: ${state.offsetY}`}</small><small>independent open call</small></div>
    </div>
    <div className="l118-graph-column"><h3>Underlying resource</h3>
     <div className="l118-node l118-object"><strong>Regular-file inode I</strong><small>same bytes: ABCDEFGH</small><small>X → I {state.showC?'and Y → I':''}</small></div>
    </div>
   </div>
   <div className="l118-explanation"><strong>Step {step+1}: {state.label}</strong><p>{state.note}</p><p>**Evidence distinction:** Equal inode targets alone do not prove shared description. The real Linux lab demonstrates the controlled `dup` sequence and observes `fdinfo pos`.</p></div>
   <div className="l118-actions"><button onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0}><ArrowLeft size={16}/> Previous</button><button onClick={()=>setStep(s=>Math.min(stages.length-1,s+1))} disabled={step===stages.length-1}>Next operation <ArrowRight size={16}/></button><button onClick={()=>setStep(0)}><RotateCcw size={16}/> Reset</button></div>
  </section>}
  {mode==='inheritance'&&<section className="l111-mode-content l118-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">PROCESS BOUNDARY · CAUSAL SIMULATION</span><h2>What does a child keep across fork versus exec?</h2><p>The FD is open in the parent. Fork copies a descriptor-table entry; exec replaces program image and applies FD_CLOEXEC. Change the boundary and descriptor flag.</p></div></div>
   <div className="l118-actions" role="group" aria-label="Process boundary">{(['fork','exec'] as const).map(b=><button key={b} aria-pressed={boundary===b} onClick={()=>setBoundary(b)}>{b==='fork'?'fork() creates a child':'execve() replaces image'}</button>)}</div>
   <label className="l118-toggle"><input type="checkbox" checked={cloexec} onChange={e=>setCloexec(e.target.checked)}/> Set FD_CLOEXEC on this descriptor</label>
   <div className="l118-inheritance"><div><small>BEFORE</small><strong>Parent FD 7</strong><span>description X · {cloexec?'CLOEXEC on':'CLOEXEC off'}</span></div><span className="l118-chevron">→</span><div><small>AFTER {boundary.toUpperCase()}</small><strong>{after?'FD 7 remains open':'FD 7 is closed'}</strong><span>{boundary==='fork'?'New child table, shared description X':cloexec?'No descriptor reference survives this exec':'Same PID, new image, X still referenced'}</span></div></div>
   <div className="l118-explanation"><strong>{after?'Reference preserved at this boundary':'Close-on-exec applied'}</strong><p>{boundary==='fork'?'A new child PID owns a separate table entry referencing the same open-file description; CLOEXEC remains recorded for any later exec.':'exec replaces the process image without creating a new PID. Entries marked close-on-exec are closed; explicitly inheritable entries may survive.'}</p><p>**Security implication:** A separate `dup` alias has its own descriptor flag. Inspect allowed handles rather than assuming the parent's policy automatically protects every alias.</p></div>
  </section>}
  {mode==='objects'&&<section className="l111-mode-content l118-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">KERNEL OBJECT LIFETIME MODELS · NOT LIVE TRAFFIC</span><h2>Pipe lifetime versus accepted socket identity</h2><p>Both pipes and sockets appear as FDs, but they have different resource semantics and are not seekable regular-file descriptions.</p></div></div>
   <div className="l118-actions" role="group" aria-label="Kernel object type"><button aria-pressed={object==='pipe'} onClick={()=>setObject('pipe')}>Pipe endpoints</button><button aria-pressed={object==='socket'} onClick={()=>setObject('socket')}>TCP listener and accept</button></div>
   {object==='pipe'?<><div className="l118-inheritance"><div><small>READER</small><strong>FD 4 + alias FD 9</strong><span>pipe:[I] · unread data buffered</span></div><span className="l118-chevron">⇄</span><div><small>WRITER</small><strong>{writerOpen?'FD 5 open':'Last writer closed'}</strong><span>pipe:[I]</span></div></div><label className="l118-toggle"><input type="checkbox" checked={writerOpen} onChange={e=>setWriterOpen(e.target.checked)}/> At least one writer reference remains open</label><div className="l118-explanation"><strong>{writerOpen?'EOF not yet guaranteed':'EOF after buffered bytes drain'}</strong><p>{writerOpen?'A remaining writer reference means the reader can wait for more bytes. Closing only one writer alias may not release this condition.':'After the last writer closes, a reader first consumes any buffered bytes and then receives EOF.'}</p></div></>:
   <><div className="l118-inheritance"><div><small>LISTENER</small><strong>socket FD 3</strong><span>bound to 127.0.0.1:ephemeral-port</span></div><span className="l118-chevron">→</span><div><small>ACCEPTED CONNECTION</small><strong>socket FD 6</strong><span>new connected socket object, separate from listener</span></div></div><div className="l118-explanation"><strong>One accepted connection is not one HTTP request</strong><p>The same connected FD may carry multiple reads and writes; HTTP keep-alive and multiplexing introduce additional protocol boundaries. Full TCP states are deferred to Cluster 1.3.</p></div></>}
  </section>}
  {mode==='evidence'&&<section className="l111-mode-content l118-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">LINUX PROCFS LAB · REAL CI EVIDENCE VERSUS BROWSER SIMULATION</span><h2>Read the experiment protocol and actual recorded status</h2><p>Only the disposable Python process, its forked child and loopback sockets are used. The exercise does not inspect other users' processes or restart PetClinic.</p></div></div>
   <div className="l118-explanation"><ShieldCheck size={18}/><strong>V3.1 capability decision: isolate, do not rebuild</strong><p>PetClinic's Java networking is inherited and its process scripts have established safety controls. Kernel FD tables themselves are not an infrastructure configuration that should be removed and rebuilt.</p></div>
   <div className="l118-actions" role="group" aria-label="Evidence source"><button aria-pressed={source==='evidence'} onClick={()=>setSource('evidence')}>Evidence record</button><button aria-pressed={source==='runner'} onClick={()=>setSource('runner')}>CI lab runner</button><button aria-pressed={source==='lab'} onClick={()=>setSource('lab')}>Linux lab source</button></div>
   {source==='evidence'?<StudyMarkdown content={evidence} sourcePath="evidence/cluster-1-1/part-1-1-8/EXECUTION_EVIDENCE_V1.md"/>:<pre className="l118-code"><code>{source==='runner'?runner:lab}</code></pre>}
  </section>}
  {mode==='assessment'&&<section className="l111-mode-content l118-workbench">
   <div className="l111-subhead"><div><span className="l111-kicker">STAFF-LEVEL FORENSIC REASONING</span><h2>Predict the ownership graph before changing production configuration</h2><p>Identify supported conclusions and name the next safe falsifying probe. These cases do not certify learner mastery.</p></div><span>CASE {caseIndex+1}/{cases.length}</span></div>
   <div className="l111-question"><h3>{question.q}</h3><div className="l111-answers">{question.answers.map((item,i)=><button key={item} aria-pressed={answer===i} className={answer===i?'active':''} onClick={()=>setAnswer(i)}><b>{String.fromCharCode(65+i)}</b>{item}</button>)}</div>
   {answer!==null&&<div className={'l111-feedback '+(answer===question.correct?'correct':'incorrect')}><strong>{answer===question.correct?'Supported by FD ownership semantics':'Unsupported inference'}</strong><p>{question.why}</p></div>}
   <div className="l111-buttons"><button disabled={caseIndex===0} onClick={()=>{setCaseIndex(n=>n-1);setAnswer(null);}}><ArrowLeft size={16}/> Previous</button><button disabled={caseIndex===cases.length-1} onClick={()=>{setCaseIndex(n=>n+1);setAnswer(null);}}>Next <ArrowRight size={16}/></button></div>
   </div>
   <div className="l111-staff"><ClipboardList size={20}/><div><strong>Independent diagnostic exercise</strong><p>Given two PIDs, FDs and equal inode targets, propose three alternative graphs and a bounded experiment to disprove each. Do not propose blindly raising ulimit or killing shared services.</p></div></div>
  </section>}
  <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic unchanged · next Part 1.1.9: limits and FD exhaustion</span></div><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'});}}>Full manuscript <FileText size={16}/></button></footer>
 </div>;
}
