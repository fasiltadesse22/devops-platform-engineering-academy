import { useEffect, useRef, useState } from 'react';
import StudyMarkdown from './StudyMarkdown';
import { Activity, ArrowLeft, ArrowRight, BookOpenText, CheckCircle2, ChevronRight, ClipboardList, Code2, ExternalLink, FileText, GitBranch, Network, PlayCircle, ShieldCheck, TerminalSquare, TriangleAlert } from 'lucide-react';
import { lesson111Manuscript as manuscript, lesson111Sections as sections } from '../lesson111Sections';
import evidence from '../../evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md?raw';
import launcherSource from '../../labs/1.1.1/launcher.c?raw';
import targetSource from '../../labs/1.1.1/target.c?raw';
import runnerSource from '../../labs/1.1.1/run-local.sh?raw';
import './lesson111.css';

type Mode = 'guide'|'model'|'labs'|'quiz'|'source';
type Path = 'external'|'builtin'|'replace';
type Step = { id:string;title:string;actor:'User'|'Kernel'|'Native runtime'|'Java & Spring';mechanism:string;before:string;after:string;proof:string;caution:string };
const steps:Step[]=[
  {id:'parse',title:'Interpret command',actor:'User',mechanism:'Bash interprets quoting, expansions, redirects, functions and builtins; the user-space caller decides whether an external executable is needed.',before:'Typed shell command',after:'Arguments and execution plan',proof:'type / command -v / inspection of shell state',caution:'Not every command needs a new process.'},
  {id:'lookup',title:'Resolve executable',actor:'User',mechanism:'For unqualified external command names, Bash searches PATH. execve itself does not search PATH. An explicit pathname bypasses this lookup.',before:'Name such as java',after:'Candidate executable pathname',proof:'command -v java; readlink -f',caution:'Command-not-found and ENOENT are not the same source of error.'},
  {id:'spawn',title:'Select process context',actor:'User',mechanism:'A typical shell creates a child via fork/clone/spawn; explicit exec can replace the shell itself. Exact implementation is shell/platform dependent.',before:'Existing shell process',after:'Either child context or same process',proof:'PID/PPID before and after (controlled experiment)',caution:'Do not assume every shell always forks.'},
  {id:'syscall',title:'Enter kernel execve',actor:'Kernel',mechanism:'The caller enters kernel mode through an architecture-specific syscall path. The kernel validates pathname, rights, binary format and runtime constraints.',before:'Caller executes previous image',after:'Exec attempt accepted or errno returned',proof:'Observed errno, or strace where permitted',caution:'An execve failure often returns; a successful exec never returns to old code.'},
  {id:'map',title:'Install new ELF image',actor:'Kernel',mechanism:'The kernel maps ELF PT_LOAD segments, obtains PT_INTERP where required, replaces old memory mappings and constructs argv/envp/auxv startup state.',before:'Old executable code and stack',after:'New mapped image and initial user stack',proof:'file/readelf; post-exec /proc/<pid>/exe and maps',caution:'ELF type DYN can be a PIE executable; metadata is not a runtime address map.'},
  {id:'loader',title:'Run native interpreter',actor:'Native runtime',mechanism:'For dynamic ELF, the loader resolves native shared libraries and relocations before control reaches the language/C runtime entry.',before:'Mapped interpreter and target',after:'Native runtime initialized or loader failure',proof:'PT_INTERP, loader error diagnostics, observed mappings',caution:'The ELF interpreter is not the JVM. Static ELF differs.'},
  {id:'java',title:'Run Java launcher and JVM',actor:'Java & Spring',mechanism:'The Java executable processes -jar, opens the archive and starts Java runtime logic. These actions are user space and depend on a successful native image start.',before:'Native Java executable initialized',after:'Java application entry may begin',proof:'Java launcher output and JVM logs',caution:'Unable to access jarfile is not evidence of failed ELF loading.'},
  {id:'ready',title:'Initialize Spring / probe ready',actor:'Java & Spring',mechanism:'Spring creates its context, connects configuration/discovery, configures routing and starts the gateway. Readiness must be verified externally.',before:'Java running',after:'Potentially reachable HTTP service',proof:'Spring logs, listener ownership and actual HTTP response',caution:'A PID or open port alone is not full application readiness.'}
];
type Case={question:string;options:string[];answer:number;why:string};
const cases:Case[]=[
{question:'The target ELF exists but execve returns ENOENT. Which investigation is strongest?',options:['Assume the JAR name is wrong','Check PT_INTERP and shebang interpreter path as well as the target pathname','Raise JVM memory'],answer:1,why:'ENOENT can mean the ELF interpreter or script interpreter is missing even when the target exists; JVM memory is unrelated.'},
{question:'Your launcher prints PID 473 before execve and its target prints PID 473 afterward. What happened?',options:['Two separate processes coincidentally shared a live PID','The same process had its executable image replaced','The kernel started Spring automatically'],answer:1,why:'A successful execve replaces a process image; in the ordinary case PID is preserved. It does not create a second PID.'},
{question:'Which layer selects /usr/bin/java when the user types just java in Bash?',options:['Bash command lookup (or a user-space helper)','The execve system call searches PATH','The Spring Boot runtime'],answer:0,why:'execve receives a pathname, not a name requiring PATH search. Shell or exec*p helpers do that lookup.'},
{question:'Why is an ELF Type: DYN file not necessarily a shared library?',options:['An ELF file can never be a library','PIE executables commonly use ET_DYN for ASLR','The JVM converts ELF binaries'],answer:1,why:'Position-independent executables are typically encoded ET_DYN and may contain a PT_INTERP dynamic linker.'},
{question:'A Java launcher reports Unable to access jarfile. What is established?',options:['The kernel failed before installing Java executable','Java launcher code executed; failure occurred after the native image started','Spring routes were ready'],answer:1,why:'The message comes from the Java launcher, so the failure is later than kernel ELF loading.'},
{question:'Which observation is insufficient to conclude PetClinic gateway readiness?',options:['A valid end-to-end HTTP response against the target route','A PID exists in ps','An externally validated dependency-aware readiness check'],answer:1,why:'A process can exist while Spring fails to initialize, its gateway has no listener, or dependencies are unavailable.'},
{question:'What is true of open descriptors across execve?',options:['They all close automatically','They normally persist except close-on-exec descriptors and other applicable rules','They all become new socket endpoints'],answer:1,why:'FD_CLOEXEC is the explicit close-on-exec exception. Detailed ownership is deferred to later parts.'},
{question:'Why is a strace diagram in this lesson not proof of actual syscall execution?',options:['Because strace was unavailable in the executed sandbox','Because Linux never uses syscalls','Because all traces are simulated'],answer:0,why:'We recorded real C behavior and /proc snapshots but no strace invocation. Proposed trace output must remain unverified.'}
];
const levels=[
{id:'user',label:'User space',description:'Shell, ELF loader, Java/JVM and Spring all run as user-space programs.'},
{id:'kernel',label:'Kernel boundary',description:'Permission, program-image mapping, task identity and syscall mediation live here.'},
{id:'application',label:'Application readiness',description:'Even after the kernel successfully installs a Java image, services must initialize and respond.'}
];
const sources=[{name:'C launcher source',text:launcherSource},{name:'C target source',text:targetSource},{name:'Safe runner script',text:runnerSource}];
function Markdown({value,sourcePath}:{value:string;sourcePath?:string}) {return <StudyMarkdown content={value} sourcePath={sourcePath} className="l111-markdown"/>;}
export default function Lesson111({sectionRequest,onSectionVisible}:{sectionRequest?:{id:string;nonce:number};onSectionVisible?:(id:string)=>void}){
  const [mode,setMode]=useState<Mode>('guide');
  const activeSectionRef=useRef('lesson111-section-0');
  const [path,setPath]=useState<Path>('external');
  const [step,setStep]=useState(0);
  const [quizIndex,setQuizIndex]=useState(0);
  const [choice,setChoice]=useState<number|null>(null);
  const [sourceIndex,setSourceIndex]=useState(0);
  const [layer,setLayer]=useState('kernel');
  const [showEvidence,setShowEvidence]=useState(false);
  const [afterExec,setAfterExec]=useState(false);

  const currentStep=steps[step];
  const quiz=cases[quizIndex];
  const go=(index:number)=>{
    const target=sections[index]?.id;
    if(!target)return;
    setMode('guide');
    window.requestAnimationFrame(()=>document.getElementById(target)?.scrollIntoView({behavior:'smooth',block:'start'}));
  };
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
      frame=0;
      let current=sections[0].id;
      for(const section of sections){
        const element=document.getElementById(section.id);
        if(element&&element.getBoundingClientRect().top<=185)current=section.id;
      }
      if(current!==activeSectionRef.current){
        activeSectionRef.current=current;
        onSectionVisible?.(current);
      }
    };
    const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update)};
    update();
    window.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{window.removeEventListener('scroll',onScroll);if(frame)window.cancelAnimationFrame(frame)};
  },[mode,onSectionVisible]);
  return <div className="l111">
    <header className="l111-header">
      <div className="l111-eyebrow"><span className="l111-dot"/> PART 1.1.1 · COMPLETE LEARNING MANUSCRIPT V1</div>
      <h1>From shell command to <em>executing Linux workload</em></h1>
      <p>Trace every execution boundary from Bash to the Linux kernel, ELF loader, JVM, Spring Boot, and a verifiably ready service. Source-grounded PetClinic context, recorded Linux labs, interactive mechanisms and Staff-level diagnosis.</p>
      <div className="l111-meta"><span><BookOpenText size={16}/> {sections.length} continuous sections</span><span><CheckCircle2 size={16}/> Standalone Linux lab verified</span><span><TriangleAlert size={16}/> PetClinic not run</span></div>
      <div className="l111-modes" role="group" aria-label="Lesson mode">
        {([['guide','Guided deep reading',BookOpenText],['model','Mechanism explorer',Network],['labs','Practical evidence',TerminalSquare],['quiz','Reasoning assessment',Activity],['source','Entire manuscript',FileText]] as const).map(([m,name,Icon])=><button key={m} className={mode===m?'active':''} aria-pressed={mode===m} onClick={()=>setMode(m)}><Icon size={16}/>{name}</button>)}
      </div>
    </header>
    {mode==='guide'&&<article className="l111-reading l111-continuous" aria-label="Continuous lesson reader">
      <div className="l111-reading-intro">
        <span className="l111-reading-label">YOUR READING EDITION · COMPLETE TECHNICAL MANUSCRIPT</span>
        <h2>Explore each mechanism with clarity.</h2>
        <p>All {sections.length} sections appear in one uninterrupted reading flow. Navigate using the course tree; examples, diagrams, evidence and assessment stay in their original learning order.</p>
        <div className="l111-reading-track"><span>Foundations</span><span>Execution mechanisms</span><span>Experiments</span><span>Engineering judgment</span></div>
      </div>
      {sections.map((section,index)=>{
        const body=index===0?section.markdown:section.markdown.replace(/^## \d+\.\s+[^\n]+\n\n?/,'');
        const kind=index===0?'Orientation':index<=2?'Foundations':index<=8?'Mechanisms':index<=10?'Project and lab setup':index<=15?'Practical labs':'Engineering mastery';
        return <section key={section.id} id={section.id} className={'l111-document-section l111-essay-section '+(index===0?'l111-orientation':'')} aria-label={section.title}>
          {index>0?<header className="l111-essay-heading">
            <span className="l111-essay-number">{String(section.number).padStart(2,'0')}</span>
            <div><span className="l111-essay-kind">{kind} · Part 1.1.1</span><h2>{section.title}</h2></div>
          </header>:<span className="l111-essay-kind">Before you begin</span>}
          <Markdown value={body}/>
          {index<sections.length-1&&<div className="l111-section-divider"><span>{String(index+1).padStart(2,'0')} / {String(sections.length-1).padStart(2,'0')}</span><span>Continue reading</span></div>}
        </section>;
      })}
      <div className="l111-finish-reading"><BookOpenText size={20}/><div><strong>All sections are available without page switching.</strong><p>Use the expandable course tree on the left to jump to any section. Reading position is not a mastery score.</p></div></div>
    </article>}
    {mode==='source'&&<section className="l111-full"><div className="l111-subhead"><div><span className="l111-kicker">SINGLE SOURCE OF TRUTH</span><h2>Entire lesson, no sections omitted</h2></div><span>{manuscript.split('\n').length} source lines</span></div><Markdown value={manuscript}/></section>}
    {mode==='model'&&<div className="l111-mode-content">
      <div className="l111-subhead"><div><span className="l111-kicker">CONCEPTUAL MODEL · NOT A KERNEL SIMULATOR</span><h2>Walk the execution journey</h2><p>Select a legitimate launch path, then inspect the mechanism and proof for each stage. A builtin need not create a process or invoke execve.</p></div></div>
      <div className="l111-paths" role="group" aria-label="Choose launch path">
        <button className={path==='external'?'active':''} onClick={()=>{setPath('external');setStep(0)}}>External command <ChevronRight size={14}/></button>
        <button className={path==='builtin'?'active':''} onClick={()=>{setPath('builtin');setStep(0)}}>Shell builtin <ChevronRight size={14}/></button>
        <button className={path==='replace'?'active':''} onClick={()=>{setPath('replace');setStep(0)}}>Shell exec replacement <ChevronRight size={14}/></button>
      </div>
      <div className="l111-path-info">{path==='external'?'Typical path: shell may create a child before execve. Implementation is not universal.':path==='builtin'?'Builtin path: the shell interprets and performs the command; there may be no new process and no target execve.':'Explicit shell exec path: shell replaces its own executable image, ordinarily retaining its PID.'}</div>
      {path==='builtin'?<div className="l111-builtin"><div className="l111-builtin-icon"><TerminalSquare size={34}/></div><h3>`cd` changes the current shell's directory</h3><p>Bash parses and executes its builtin. There is no reason to start an external ELF for this operation. A child process could not modify the parent shell's cwd. Inspect the manuscript's shell resolution section for the precise scope and exceptions.</p><button onClick={()=>go(2)}>Read the authoritative explanation <ArrowRight size={16}/></button></div>:<>
        <div className="l111-journey" aria-label="Execution stage steps">{steps.map((s,i)=><button key={s.id} onClick={()=>setStep(i)} className={step===i?'active':''}><span>{i+1}</span><strong>{s.title}</strong><small>{s.actor}</small></button>)}</div>
        <div className="l111-mechanism"><div className="l111-mechanism-top"><span>STAGE {step+1} / {steps.length}</span><h3>{currentStep.title}</h3><span className={'l111-actor '+(currentStep.actor==='Kernel'?'kernel':'user')}>{currentStep.actor}</span></div>
          <p className="l111-mechanism-body">{currentStep.mechanism}</p>
          <div className="l111-tx"><div><small>BEFORE</small><strong>{currentStep.before}</strong></div><ArrowRight size={26}/><div><small>AFTER / BRANCH</small><strong>{currentStep.after}</strong></div></div>
          <div className="l111-mechanism-grid"><div><b>What would establish it?</b><p>{currentStep.proof}</p></div><div><b>Common trap</b><p>{currentStep.caution}</p></div></div>
          <div className="l111-buttons"><button disabled={step===0} onClick={()=>setStep(i=>i-1)}><ArrowLeft size={16}/> Back</button><button disabled={step===steps.length-1} onClick={()=>setStep(i=>i+1)}>Continue <ArrowRight size={16}/></button></div>
        </div></>}
      <div className="l111-subhead"><div><span className="l111-kicker">OWNERSHIP MAP</span><h2>Kernel mode is not “everything Linux”</h2></div></div>
      <div className="l111-layer-diagram">{levels.map(x=><button key={x.id} className={layer===x.id?'active':''} onClick={()=>setLayer(x.id)}><span>{x.label}</span><small>{x.id==='kernel'?'syscall & ELF mapping':x.id==='user'?'Bash / loader / JVM':'Spring / HTTP readiness'}</small></button>)}</div>
      <div className="l111-layer-explain"><strong>{levels.find(x=>x.id===layer)?.label}</strong><p>{levels.find(x=>x.id===layer)?.description}</p><p>Compare this interactive orientation to the full mechanism explanations and actual shell/ELF observations in the guided reader.</p></div>
      <section className="l111-image-model">
        <div className="l111-subhead"><div><span className="l111-kicker">PROCESS-IMAGE TRANSITION · CONTROLLED C LAB</span><h2>Same kernel PID, new program image</h2><p>The launcher called execve on the target. Toggle to compare conceptual user-space mappings; the PID in this recorded sample stayed 473.</p></div></div>
        <div className="l111-image-control"><button aria-pressed={!afterExec} className={!afterExec?'active':''} onClick={()=>setAfterExec(false)}>Before execve · launcher</button><button aria-pressed={afterExec} className={afterExec?'active':''} onClick={()=>setAfterExec(true)}>After execve · target</button></div>
        <div className="l111-image-canvas">
          <div className="l111-pid-banner">KERNEL TASK IDENTITY <strong>PID 473</strong><small>preserved across successful execve</small></div>
          <div className="l111-address-space" aria-label="Schematic user-space address mappings">
            <div className="l111-memory-row"><small>Initial stack</small><strong>{afterExec?'New argv/envp/auxv and target stack':'Launcher argv/envp and stack'}</strong></div>
            <div className="l111-memory-row"><small>Dynamic loader / libraries</small><strong>{afterExec?'ELF interpreter for target':'ELF interpreter for launcher'}</strong></div>
            <div className="l111-memory-row"><small>Executable text</small><strong>{afterExec?'target ELF instructions':'launcher ELF instructions'}</strong></div>
            <div className="l111-memory-row"><small>Writable segments</small><strong>{afterExec?'target data + BSS':'launcher data + BSS'}</strong></div>
          </div>
          <div className="l111-mem-notes"><div><b>What survives?</b><p>PID, cwd, many resource limits and open FDs unless FD_CLOEXEC applies; credentials and signals have important exceptions.</p></div><div><b>What is replaced?</b><p>Prior executable code, mappings, stack and user-space runtime state. The kernel does not initialize Spring Boot here.</p></div></div>
        </div>
        <p className="l111-image-disclaimer">Schematic only; segment addresses are intentionally omitted because ASLR and loader behavior vary. The PID 473 shown is from the recorded lab, not the user's running machine.</p>
      </section>
      <div className="l111-caution"><TriangleAlert size={18}/><span>These diagrams represent conceptual causal stages; they do not execute kernel syscalls or demonstrate a running PetClinic gateway.</span></div>
    </div>}
    {mode==='labs'&&<div className="l111-mode-content">
      <div className="l111-subhead"><div><span className="l111-kicker">EVIDENCE-FIRST LABORATORY</span><h2>Inspect the real Linux experiment</h2><p>Standalone C lab actually ran in an isolated Debian Linux container. PetClinic, strace and systemd experiments remain unverified.</p></div></div>
      <div className="l111-evidence-cards"><div><CheckCircle2 size={21}/><strong>Verified</strong><p>GCC compilation, ELF inspection, same-PID exec, /proc observation and three errno failures.</p></div><div><TriangleAlert size={21}/><strong>Deferred</strong><p>strace unavailable. PetClinic gateway not built or launched; no network or readiness observations.</p></div><div><ShieldCheck size={21}/><strong>Guardrails</strong><p>Disposable directory, fake token only, no real credentials or broad host-limit changes.</p></div></div>
      <div className="l111-lab-protocol"><h3>Experiment contract</h3><div className="l111-protocol-track">{['Predict','Setup','Execute','Observe','Interpret','Disprove','Verify','Conclude'].map((s,i)=><span key={s}><b>{i+1}</b>{s}</span>)}</div><p>Each part of the lab should say what is planned, what was observed, and what remains unknown. An illustrative React model is never runtime verification.</p></div>
      <div className="l111-code-preview"><div className="l111-code-top"><span><Code2 size={17}/> Reproducible lab source</span><div>{sources.map((s,i)=><button key={s.name} className={sourceIndex===i?'active':''} onClick={()=>setSourceIndex(i)}>{s.name}</button>)}</div></div><pre><code>{sources[sourceIndex].text}</code></pre></div>
      <button className="l111-evidence-toggle" aria-expanded={showEvidence} onClick={()=>setShowEvidence(x=>!x)}><FileText size={17}/> {showEvidence?'Hide':'Read'} complete captured evidence <ChevronRight size={15}/></button>
      {showEvidence&&<Markdown value={evidence} sourcePath="evidence/cluster-1-1/part-1-1-1/EXECUTION_EVIDENCE_V1.md"/>}
      <div className="l111-caution"><TriangleAlert size={18}/><span>Run only in an owned Linux environment. The exact observed PID 473 and binary hashes are specific to the recorded environment, not universal expected output.</span></div>
    </div>}
    {mode==='quiz'&&<section className="l111-mode-content">
      <div className="l111-subhead"><div><span className="l111-kicker">CAUSAL REASONING · NO ARTIFICIAL COMPLETION</span><h2>Defend the mechanism, not a guess</h2><p>Each case tests a source/kernel/JVM boundary. Feedback appears after selecting an answer; quiz interaction does not certify mastery.</p></div><span>CASE {quizIndex+1} / {cases.length}</span></div>
      <div className="l111-question"><h3>{quiz.question}</h3><div className="l111-answers">{quiz.options.map((o,i)=><button key={o} onClick={()=>setChoice(i)} aria-pressed={choice===i} className={choice===i?'active':''}><b>{String.fromCharCode(65+i)}</b>{o}</button>)}</div>
        {choice!==null&&<div className={'l111-feedback '+(choice===quiz.answer?'correct':'incorrect')}><strong>{choice===quiz.answer?'Mechanistically sound':'Reconsider the execution boundary'}</strong><p>{quiz.why}</p></div>}
        <div className="l111-buttons"><button disabled={quizIndex===0} onClick={()=>{setQuizIndex(i=>i-1);setChoice(null)}}><ArrowLeft size={16}/> Previous case</button><button disabled={quizIndex===cases.length-1} onClick={()=>{setQuizIndex(i=>i+1);setChoice(null)}}>Next case <ArrowRight size={16}/></button></div>
      </div><div className="l111-staff"><ClipboardList size={21}/><div><strong>Staff-level extension</strong><p>For each answer, write what observable result would prove you wrong, who owns the failing layer, and the least invasive probe that would discriminate between competing diagnoses.</p></div></div>
    </section>}
    <footer className="l111-footer"><div><GitBranch size={18}/><span>PetClinic baseline <code>e8b747ab</code> · unchanged · next Part 1.1.2</span></div><a target="_blank" rel="noreferrer" href="https://github.com/fasiltadesse22/devops-platform-engineering-academy/tree/main/docs/lessons/cluster-1-1">Lesson source <ExternalLink size={14}/></a><button onClick={()=>{setMode('source');window.scrollTo({top:0,behavior:'smooth'})}}>Full manuscript <PlayCircle size={15}/></button></footer>
  </div>;
}
