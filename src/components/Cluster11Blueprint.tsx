import { useEffect, useState } from 'react';
import StudyMarkdown from './StudyMarkdown';
import { AlertTriangle, ArrowRight, BookOpenText, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, FileText, GitBranch, Layers, ListTree, Search, Server, ShieldAlert, Terminal } from 'lucide-react';
import data from '../data/cluster11Blueprint.json';
import fullBlueprint from '../../docs/blueprints/CLUSTER_1_1_LINUX_EXECUTION_BLUEPRINT_V1.md?raw';
import './cluster11.css';

type Page = 'explore' | 'source';
type ProcessStep = { id: string; label: string; mechanism: string; warning: string; probe: string };
type DiagnosticCase = { symptom: string; narrative: string; choices: { label: string; reason: string; preferred: boolean }[]; principle: string };
const processSteps: ProcessStep[] = [
  { id: 'launch', label: 'Supervisor / shell', mechanism: 'A user-space caller prepares arguments and environment. The kernel enforces permission checks when a process attempts to execute a program.', warning: 'A command line or unit declaration is not proof that a live process exists.', probe: 'Inspect the unit or shell command, UID and actual process start identity.' },
  { id: 'spawn', label: 'fork() / clone()', mechanism: 'Linux creates task context and manages PID/TID identity, parent relationships and inheritable resources. The exact fork/clone model depends on runtime.', warning: 'Threads, processes, PIDs and TIDs are not interchangeable.', probe: 'Compare ps process tree with /proc/<pid>/task and per-task identity.' },
  { id: 'exec', label: 'execve()', mechanism: 'The kernel replaces the executable image while retaining the process identity; inherited descriptors may be closed if FD_CLOEXEC is set.', warning: 'execve does not create an additional process by itself.', probe: 'Compare /proc/<pid>/exe, cmdline, maps and descriptor inheritance.' },
  { id: 'work', label: 'Runnable / sleeping', mechanism: 'Tasks alternate between runnable CPU work and sleeping/waiting for events. D-state sleep can be uninterruptible while the kernel waits.', warning: 'High response latency does not imply high CPU, and a sleeping task may still own open requests.', probe: 'Use task states, context switches, CPU sampling and pressure counters.' },
  { id: 'signal', label: 'Signal / exit', mechanism: 'SIGTERM can be handled; SIGKILL cannot be caught. The kernel records termination, and a parent may collect exit status via wait().', warning: 'Sending a signal is not equivalent to a successful graceful shutdown; exit 137 alone does not prove OOM.', probe: 'Cross-correlate wait status, service journal, kernel/cgroup events.' },
  { id: 'reap', label: 'Zombie / reaped', mechanism: 'After termination, an unreaped child may remain zombie until its parent consumes exit status; its PID can later be reused.', warning: 'A zombie is not a process doing CPU work and cannot be removed by signaling it.', probe: 'Inspect PPID, STAT=Z, parent wait and start-time evidence.' }
];
const diagnosticCases: DiagnosticCase[] = [
  { symptom: 'Gateway disappears; wrapper reports exit 137', narrative: 'A service is gone. The first explanation offered is “the JVM ran out of heap.” What evidence best distinguishes kernel/cgroup OOM from another SIGKILL source?', choices: [
    { label: 'Read memory.events and kernel/journal OOM records, then correlate the target PID and cgroup', reason: 'Most diagnostic: compare recorded OOM kill evidence to the target cgroup and timeline; JVM OOME or manual SIGKILL still remain alternatives until corroborated.', preferred: true },
    { label: 'Check whether the shell printed 137, then declare OOM', reason: 'Insufficient. 137 often represents termination by SIGKILL through a wrapper. It is not a proof of why SIGKILL occurred.', preferred: false },
    { label: 'Increase JVM -Xmx immediately without measuring memory.current', reason: 'Dangerous guess: a larger heap may worsen a cgroup memory limit. Identify the enforcement layer first.', preferred: false }
  ], principle: 'Exit status is a symptom; kernel and cgroup evidence can establish or disprove the kill mechanism.' },
  { symptom: 'Service is slow but CPU usage is low', narrative: 'CPU graphs look healthy. What can distinguish blocked work from CPU throttling or waiting for an external dependency?', choices: [
    { label: 'Compare task states, run queue, cpu.stat throttling, pressure, FDs and request timing', reason: 'Most diagnostic: time-aligned task and cgroup evidence can distinguish sleeping I/O from runnable CPU backlog and quota throttling.', preferred: true },
    { label: 'Conclude the network must be broken because CPU is low', reason: 'Low CPU also occurs with disk wait, locks, pool starvation, scheduling and deliberate sleeping; corroborate at the OS boundary.', preferred: false },
    { label: 'Restart gateway repeatedly and watch if it briefly recovers', reason: 'A restart changes state and may hide the cause. Preserve evidence first and protect availability.', preferred: false }
  ], principle: 'Latency, runnable CPU time and wall-clock waiting are different quantities.' },
  { symptom: 'New socket opens fail under load', narrative: 'Requests fail during bursts; the developer suggests increasing all file limits. What is the discriminating first step?', choices: [
    { label: 'Inspect per-process fd count and limits; capture EMFILE versus ENFILE with the actual syscall error', reason: 'Most diagnostic: identify whether the process hit RLIMIT_NOFILE, the host ran out of file handles, or another socket/connection constraint failed.', preferred: true },
    { label: 'Assume every TIME_WAIT entry consumes a live process FD', reason: 'Incorrect. TCP states and open process descriptors have different lifecycles and counting semantics.', preferred: false },
    { label: 'Run ulimit -n 1000000 in a different terminal and call it fixed', reason: 'A shell limit change is inherited by its children, not magically applied to a running systemd process. It can also conceal leaks.', preferred: false }
  ], principle: 'FD tables, socket lifetime and process/system-wide limits must be considered separately.' },
  { symptom: 'PID exists but the gateway is unavailable', narrative: 'The supervisor reports active; the browser receives errors. Which observations test whether the process is alive but not ready?', choices: [
    { label: 'Compare health/route responses, startup logs, systemd state, Eureka/Config dependency evidence and listener ownership', reason: 'Most diagnostic: process existence, port bound, app readiness and upstream dependency availability are distinct claims.', preferred: true },
    { label: 'Treat ActiveState=active as proof that API routes work', reason: 'A supervisor tracks a process/service state, not complete business request readiness.', preferred: false },
    { label: 'Disable restarts so the PID remains stable', reason: 'May preserve diagnosis context but does not test why the service is unavailable or restore a dependency.', preferred: false }
  ], principle: 'Process liveness is not application readiness; a single status is not a complete operational conclusion.' }
];
const guide = [
  { title: 'Start with an engineering claim', text: 'Write what you think the Linux kernel or supervisor is doing, then predict an observable difference between competing causes.' },
  { title: 'Choose a safe, discriminating probe', text: 'Prefer read-only snapshots first, then controlled traces or failure injection only inside an owned, bounded Linux environment.' },
  { title: 'Collect provenance and counterfactuals', text: 'Record environment, process start identity, cgroup path, timestamp and commands. Explain what evidence would reject your hypothesis.' },
  { title: 'Separate blueprint from execution', text: 'This academy stage supplies experiment contracts, not runtime output. No PetClinic process was started, stopped or altered here.' }
];
export default function Cluster11Blueprint({onOpenLesson,onOpenLesson112,onOpenLesson113,onOpenLesson114,onOpenLesson115,initialPart='1.1.1',focusPart=false}:{onOpenLesson:()=>void;onOpenLesson112:()=>void;onOpenLesson113:()=>void;onOpenLesson114:()=>void;onOpenLesson115:()=>void;initialPart?:string;focusPart?:boolean}) {
  const [mode,setMode] = useState<Page>('explore');
  const [activeChapter,setActiveChapter] = useState(data.parts.find(p=>p.id===initialPart)?.chapter??'C01');
  const [activePart,setActivePart] = useState(initialPart);
  const [activeStep,setActiveStep] = useState('launch');
  const [activeCase,setActiveCase] = useState(0);
  const [choice,setChoice] = useState<number|null>(null);
  const [showChecklist,setShowChecklist] = useState(false);
  const [checklist,setChecklist] = useState<number[]>([]);
  const selected = data.parts.find(p=>p.id===activePart) ?? data.parts[0];
  const currentStep = processSteps.find(s=>s.id===activeStep) ?? processSteps[0];
  const scenario = diagnosticCases[activeCase];
  const scrollPart=(id:string)=>document.getElementById('bp-part-'+id.replaceAll('.','-'))?.scrollIntoView({behavior:'smooth',block:'start'});
  const choosePart=(id:string)=>{
    const part=data.parts.find(x=>x.id===id);
    if(!part)return;
    setActivePart(id);setActiveChapter(part.chapter);
    scrollPart(id);
  };
  const chooseChapter=(id:string)=>{
    const chapter=data.chapters.find(c=>c.id===id);
    if(!chapter)return;
    setActiveChapter(id);setActivePart(chapter.parts[0]);
    document.getElementById('bp-chapter-'+id)?.scrollIntoView({behavior:'smooth',block:'start'});
  };
  useEffect(()=>{
    if(!focusPart)return;
    const frame=window.requestAnimationFrame(()=>scrollPart(initialPart));
    return ()=>window.cancelAnimationFrame(frame);
  },[initialPart,focusPart]);
  return <div className="blueprint-page">
    <header className="bp-hero">
      <div className="bp-eyebrow"><span className="bp-live-dot"/> CLUSTER 1.1 · DEEP-LEARNING BLUEPRINT V1.0</div>
      <h1>Linux execution & <span>diagnostic primitives</span></h1>
      <p>Understand how the kernel creates, schedules, supervises, constrains and terminates the processes behind a production Spring service. This is the complete learning plan—not executed lessons.</p>
      <div className="bp-hero-meta"><span><Layers size={15}/> 7 chapters</span><span><BookOpenText size={15}/> 24 scoped parts</span><span><ShieldAlert size={15}/> 5 authored lessons · mastery unassessed</span></div>
      <div className="bp-switch" role="group" aria-label="Blueprint reading mode"><button className={mode==='explore'?'selected':''} onClick={()=>setMode('explore')}><ListTree size={16}/> Interactive explorer</button><button className={mode==='source'?'selected':''} onClick={()=>setMode('source')}><FileText size={16}/> Full authoritative blueprint</button></div>
    </header>

    {mode==='source'?<section className="bp-source"><div className="bp-source-header"><span><FileText size={16}/> Complete source document</span><span>{fullBlueprint.split('\n').length.toLocaleString()} lines · no abridgement</span></div><StudyMarkdown content={fullBlueprint} className="blueprint-source-prose"/></section>:<>
      <section className="bp-overview" aria-label="Blueprint learning path">
        <div className="bp-section-head"><div><span className="bp-kicker">DEPENDENCY-FIRST DESIGN</span><h2>Seven chapters, one causal learning path</h2></div><span className="bp-planned-label">Scope ready · lessons planned</span></div>
        <div className="bp-chapter-rail">{data.chapters.map((ch,i)=><button key={ch.id} aria-pressed={activeChapter===ch.id} onClick={()=>chooseChapter(ch.id)} className={'bp-chapter-tile '+(ch.id===activeChapter?'active':'')}><span className="bp-chapter-number">{String(i+1).padStart(2,'0')}</span><span className="bp-chapter-name">{ch.title}</span><span className="bp-chapter-parts">{ch.parts.length} parts <ChevronRight size={14}/></span></button>)}</div>
      </section>

      <section className="bp-flow-reader" aria-label="Continuous chapter and part blueprint">
        <div className="bp-flow-intro"><span className="bp-kicker">CONTINUOUS LEARNING CONTRACT</span><h2>All 24 part specifications, in reading order</h2><p>Use the expandable course tree in the left sidebar to jump to any chapter or part. Parts 1.1.1 through 1.1.5 are authored and available separately; later parts remain planned.</p></div>
        {data.chapters.map((chapter,index)=><section key={chapter.id} id={'bp-chapter-'+chapter.id} className="bp-flow-chapter">
          <div className="bp-flow-chapter-head"><span>CHAPTER {String(index+1).padStart(2,'0')} · {chapter.id}</span><h2>{chapter.title}</h2><p>{chapter.question}</p><div className="bp-flow-outcome"><strong>Learning outcome:</strong> {chapter.outcome}</div></div>
          {chapter.parts.map(partId=>{
            const part=data.parts.find(p=>p.id===partId)!;
            const next=data.parts.filter(p=>p.prerequisites.includes(part.id));
            return <article key={part.id} id={'bp-part-'+part.id.replaceAll('.','-')} className={'bp-flow-part '+(selected.id===part.id?'selected':'')}>
              <div className="bp-flow-title"><div><span className="bp-kicker">PART {part.id} · SCOPE CONTRACT</span><h3>{part.title}</h3></div><span className={'bp-flow-status '+(part.status==='available'?'available':'')}>{part.status==='available'?'Lesson available':'Planned'}</span></div>
              {(['1.1.1','1.1.2','1.1.3','1.1.4','1.1.5'].includes(part.id))&&<div className="bp-flow-cta">The complete Part {part.id} manuscript and its bounded Linux evidence are available. PetClinic runtime remains unverified. <button onClick={part.id==='1.1.5'?onOpenLesson115:part.id==='1.1.4'?onOpenLesson114:part.id==='1.1.3'?onOpenLesson113:part.id==='1.1.2'?onOpenLesson112:onOpenLesson}>Read full interactive lesson <ArrowRight size={15}/></button></div>}
              <div className="bp-flow-sections">
                <section><h4><Layers size={16}/> Internal mechanisms</h4><p>{part.mechanisms}</p></section>
                <section><h4><Terminal size={16}/> Experiment specification</h4><p>{part.plannedExperiment}</p></section>
                <section><h4><AlertTriangle size={16}/> Failure/misconception</h4><p>{part.failureTest}</p></section>
                <section><h4><Search size={16}/> Evidence required</h4><p>{part.evidence}</p></section>
                <section><h4><ShieldAlert size={16}/> Architecture boundary</h4><p>{part.boundary}</p></section>
                <section><h4><CheckCircle2 size={16}/> Senior/Staff exit test</h4><p>{part.mastery}</p></section>
              </div>
              <div className="bp-flow-dependencies"><GitBranch size={15}/><span>Prerequisites: {part.prerequisites.length?part.prerequisites.map((dep,i)=><button key={dep} onClick={()=>choosePart(dep)}>{dep}{i<part.prerequisites.length-1?',':''}</button>):'Entry foundation'}.</span>
                {next.length>0&&<span>Unlocks: {next.map((later,i)=><button key={later.id} onClick={()=>choosePart(later.id)}>{later.id}{i<next.length-1?',':''}</button>)}</span>}
              </div>
            </article>;
          })}
        </section>)}
      </section>

      <section className="bp-visual-section"><div className="bp-section-head"><div><span className="bp-kicker">CONCEPTUAL MODEL · NOT A LIVE KERNEL SIMULATOR</span><h2>What happens to a Linux task?</h2></div></div><p className="bp-section-intro">Select a step to see the mechanism, common wrong inference and the observation a future lesson must obtain. This is an illustrative path; actual Linux tasks may loop between states or follow different branches.</p>
        <div className="bp-process-chain" role="group" aria-label="Illustrative process lifecycle steps">{processSteps.map((s,i)=><div className="bp-chain-item" key={s.id}><button className={activeStep===s.id?'active':''} aria-pressed={activeStep===s.id} onClick={()=>setActiveStep(s.id)}><span className="bp-chain-index">{i+1}</span><span>{s.label}</span></button>{i<processSteps.length-1&&<ArrowRight size={18}/>}</div>)}</div>
        <div className="bp-visual-explanation"><div><span className="bp-kicker">MECHANISM</span><p>{currentStep.mechanism}</p></div><div><span className="bp-kicker">MISCONCEPTION</span><p>{currentStep.warning}</p></div><div><span className="bp-kicker">HOW TO INVESTIGATE</span><p>{currentStep.probe}</p></div></div>
      </section>

      <section className="bp-visual-section"><div className="bp-section-head"><div><span className="bp-kicker">DIFFERENTIAL DIAGNOSIS WORKSHOP</span><h2>Choose evidence before choosing a fix</h2></div><span className="bp-planned-label">Illustrative case study</span></div><p className="bp-section-intro">Reason about one of four plausible incidents. Answer to reveal an explanation; this does not execute a fault injection or mark a lesson completed.</p>
        <div className="bp-scenario-tabs" role="group" aria-label="Select diagnostic case">{diagnosticCases.map((c,i)=><button key={c.symptom} aria-pressed={activeCase===i} onClick={()=>{setActiveCase(i);setChoice(null)}} className={activeCase===i?'active':''}>Case {i+1}</button>)}</div>
        <div className="bp-case"><div className="bp-case-header"><AlertTriangle size={20}/><div><strong>{scenario.symptom}</strong><p>{scenario.narrative}</p></div></div><div className="bp-options">{scenario.choices.map((o,i)=><button key={o.label} aria-pressed={choice===i} onClick={()=>setChoice(i)} className={choice===i?'active':''}><span>{String.fromCharCode(65+i)}</span>{o.label}</button>)}</div>{choice!==null&&<div className={'bp-feedback '+(scenario.choices[choice].preferred?'preferred':'caution')}><strong>{scenario.choices[choice].preferred?'A discriminating approach':'A weaker inference'}</strong><p>{scenario.choices[choice].reason}</p><p><strong>Principle:</strong> {scenario.principle}</p></div>}</div>
      </section>

      <section className="bp-visual-section"><div className="bp-section-head"><div><span className="bp-kicker">SAFETY AND EVIDENCE CONTRACT</span><h2>Before a future Linux lab</h2></div></div><div className="bp-evidence-grid">{guide.map((g,i)=><div key={g.title} className="bp-evidence-card"><span>{String(i+1).padStart(2,'0')}</span><h3>{g.title}</h3><p>{g.text}</p></div>)}</div>
        <button className="bp-checklist-button" aria-expanded={showChecklist} onClick={()=>setShowChecklist(v=>!v)}><ClipboardCheck size={17}/> Pre-experiment planning checklist {showChecklist?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</button>
        {showChecklist&&<div className="bp-checklist">{['I have a disposable owned Linux host or VM and identified effective privileges.','I know how to stop the experiment and preserve host headroom.','I have pinned PetClinic and external config revisions before any runtime claim.','I will distinguish source-inspected, planned and observed evidence.','I will avoid credentials, paid AI calls and dangerous global resource exhaustion.'].map((t,i)=><label key={t}><input type="checkbox" checked={checklist.includes(i)} onChange={e=>setChecklist(old=>e.target.checked?[...old,i]:old.filter(x=>x!==i))}/>{t}</label>)}<p>These ticks are **session-local planning notes**, not verified experiment evidence or lesson completion.</p></div>}
      </section>

      <div className="bp-finish"><div><Server size={21}/><strong>Next executable part: 1.1.6</strong><p>Study systemd service supervision, units and restart semantics next; preserve the verified Part 1.1.5 child-lifecycle evidence.</p></div><button onClick={()=>{choosePart('1.1.6')}}>Review Part 1.1.6 scope <ArrowRight size={16}/></button></div>
    </>}
  </div>;
}
