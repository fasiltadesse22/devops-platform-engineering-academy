import { useRef, useState, type ReactNode, isValidElement } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy, FileCode2, Info, Terminal } from 'lucide-react';
import './studyMarkdown.css';

type StudyMarkdownProps = { content: string; className?: string };

const noteLabels = [
  'Guiding question', 'Important', 'Exit criteria of this part', 'Prediction exercise',
  'Prediction', 'Interpretation', 'Misconception', 'Correction', 'Operational consequence',
  'Production trap', 'Project-first decision', 'Safety', 'Failure case', 'Verification',
  'Challenge', 'Causal inference', 'Key insight', 'What it does not prove',
  'Observed → mechanism', 'Inference supported by this controlled lab'
];

/** Upgrade already authored key statements to accessible callouts. All wording remains unchanged. */
export function emphasizeExistingNotes(source: string): string {
  const expression = new RegExp('^(\\*\\*(?:' + noteLabels.join('|') + '):\\*\\*[^\\n]*)
}

function extractText(value: ReactNode): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(extractText).join('');
  if (isValidElement(value)) return extractText((value.props as {children?: ReactNode}).children);
  return '';
}

function CodePanel({children}: {children?:ReactNode}) {
  const [copied,setCopied] = useState(false);
  const pre = useRef<HTMLPreElement>(null);
  const child = Array.isArray(children) ? children.find(isValidElement) : children;
  const className = isValidElement(child) ? ((child.props as {className?:string}).className ?? '') : '';
  const lang = /language-([\w-]+)/.exec(className)?.[1] ?? 'text';
  const copy = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(pre.current?.innerText ?? extractText(children));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Copy may be blocked on an insecure origin. Source remains available to select.
    }
  };
  return <figure className={'study-code '+(lang==='text'?'study-code-figure':'')}>
    <figcaption className="study-code-bar">
      <span>{lang==='text'?<FileCode2 size={15}/>:<Terminal size={15}/>} {lang==='text'?'Diagram / output':lang.toUpperCase()}</span>
      <button type="button" onClick={copy} aria-label={copied?'Copied':'Copy code'}>
        {copied?<Check size={14}/>:<Copy size={14}/>} {copied?'Copied':'Copy'}
      </button>
    </figcaption>
    <pre ref={pre}>{children}</pre>
  </figure>;
}

/** One source-based rendering contract for technical prose and evidence. */
export default function StudyMarkdown({content,className=''}: StudyMarkdownProps) {
  return <div className={'markdown study-prose '+className}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      pre: ({children})=><CodePanel>{children}</CodePanel>,
      table: ({children})=><div className="study-table-scroll" role="region" aria-label="Scrollable comparison table" tabIndex={0}><table>{children}</table></div>,
      blockquote: ({children})=><aside className="study-note"><Info size={17} aria-hidden="true"/><div>{children}</div></aside>
    }}>{emphasizeExistingNotes(content)}</ReactMarkdown>
  </div>;
}
);
  let fence: string | null = null;
  let width = 0;
  return source.split('\n').map(line => {
    const marker = /^\s*(\x60{3,}|~{3,})/.exec(line)?.[1];
    if(marker){
      if(!fence){ fence = marker[0]; width = marker.length; }
      else if(marker[0] === fence && marker.length >= width){ fence = null; }
      return line;
    }
    return !fence && expression.test(line) ? '> ' + line : line;
  }).join('\n');
}

function extractText(value: ReactNode): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(extractText).join('');
  if (isValidElement(value)) return extractText((value.props as {children?: ReactNode}).children);
  return '';
}

function CodePanel({children}: {children?:ReactNode}) {
  const [copied,setCopied] = useState(false);
  const pre = useRef<HTMLPreElement>(null);
  const child = Array.isArray(children) ? children.find(isValidElement) : children;
  const className = isValidElement(child) ? ((child.props as {className?:string}).className ?? '') : '';
  const lang = /language-([\w-]+)/.exec(className)?.[1] ?? 'text';
  const copy = async () => {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(pre.current?.innerText ?? extractText(children));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Copy may be blocked on an insecure origin. Source remains available to select.
    }
  };
  return <figure className={'study-code '+(lang==='text'?'study-code-figure':'')}>
    <figcaption className="study-code-bar">
      <span>{lang==='text'?<FileCode2 size={15}/>:<Terminal size={15}/>} {lang==='text'?'Diagram / output':lang.toUpperCase()}</span>
      <button type="button" onClick={copy} aria-label={copied?'Copied':'Copy code'}>
        {copied?<Check size={14}/>:<Copy size={14}/>} {copied?'Copied':'Copy'}
      </button>
    </figcaption>
    <pre ref={pre}>{children}</pre>
  </figure>;
}

/** One source-based rendering contract for technical prose and evidence. */
export default function StudyMarkdown({content,className=''}: StudyMarkdownProps) {
  return <div className={'markdown study-prose '+className}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
      pre: ({children})=><CodePanel>{children}</CodePanel>,
      table: ({children})=><div className="study-table-scroll" role="region" aria-label="Scrollable comparison table" tabIndex={0}><table>{children}</table></div>,
      blockquote: ({children})=><aside className="study-note"><Info size={17} aria-hidden="true"/><div>{children}</div></aside>
    }}>{emphasizeExistingNotes(content)}</ReactMarkdown>
  </div>;
}
