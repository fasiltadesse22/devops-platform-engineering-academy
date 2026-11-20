import { useState } from 'react';
import { BookOpenText, CheckCircle2, ChevronDown, ChevronRight, Circle, Layers, ListTree } from 'lucide-react';
import { roadmap } from '../roadmap';
import blueprint from '../data/cluster11Blueprint.json';
import { lesson111Sections } from '../lesson111Sections';
import { lesson112Sections } from '../lesson112Sections';
import { lesson113Sections } from '../lesson113Sections';
import { lesson114Sections } from '../lesson114Sections';
import { lesson115Sections } from '../lesson115Sections';

type Props = {
  currentView: string;
  currentBlueprintPart: string;
  currentLessonSection: string;
  onPhase: (phase: number) => void;
  onCluster: (cluster: string) => void;
  onBlueprint: () => void;
  onBlueprintPart: (part: string) => void;
  onLesson: () => void;
  onLesson112: () => void;
  onLesson113: () => void;
  onLesson114: () => void;
  onLesson115: () => void;
  onLessonSection: (section: string) => void;
};

const chapterPart = (chapter: string) => blueprint.chapters.find(c => c.id === chapter)?.parts[0] ?? '1.1.1';

export default function AcademyTreeNav({
  currentView, currentBlueprintPart, currentLessonSection,
  onPhase, onCluster, onBlueprint, onBlueprintPart, onLesson, onLesson112, onLesson113, onLesson114, onLesson115, onLessonSection
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'phase-1': true,
    'cluster-1.1': true,
    'chapter-C01': true,
    'part-1.1.1': true,
    'part-1.1.2': false,
    'part-1.1.3': false,
    'part-1.1.4': false,
    'part-1.1.5': false
  });
  const isOpen = (key: string) => Boolean(expanded[key]);
  const toggle = (key: string) => setExpanded(previous => ({ ...previous, [key]: !previous[key] }));
  return <div className="academy-tree" role="tree" aria-label="Course phase, cluster, chapter and part navigation">
    <div className="tree-heading"><ListTree size={16}/> Course contents <span>{roadmap.phases.length} phases</span></div>
    {roadmap.phases.map(phase => <div key={phase.id} role="treeitem" aria-expanded={isOpen('phase-'+phase.id)} className="tree-branch tree-phase">
      <div className="tree-node">
        <button className="tree-toggle" aria-label={(isOpen('phase-'+phase.id)?'Collapse':'Expand')+' Phase '+phase.id} aria-expanded={isOpen('phase-'+phase.id)} onClick={() => toggle('phase-'+phase.id)}>{isOpen('phase-'+phase.id)?<ChevronDown size={15}/>:<ChevronRight size={15}/>}</button>
        <button className="tree-text tree-phase-name" onClick={()=>{ onPhase(phase.id); if(!isOpen('phase-'+phase.id))toggle('phase-'+phase.id); }}><span className="tree-number">{String(phase.id).padStart(2,'0')}</span><span>{phase.title}</span></button>
      </div>
      {isOpen('phase-'+phase.id)&&<div role="group" className="tree-children">
        {phase.clusters.map(cluster => <div role="treeitem" key={cluster.id} aria-expanded={cluster.id==='1.1'?isOpen('cluster-1.1'):undefined} className="tree-branch tree-cluster">
          <div className="tree-node">
            {cluster.id==='1.1'?<button className="tree-toggle" aria-label={(isOpen('cluster-1.1')?'Collapse':'Expand')+' Cluster 1.1'} aria-expanded={isOpen('cluster-1.1')} onClick={()=>toggle('cluster-1.1')}>{isOpen('cluster-1.1')?<ChevronDown size={14}/>:<ChevronRight size={14}/>}</button>:<span className="tree-toggle-placeholder"/>}
            <button className={'tree-text '+(currentView==='clusters'&&currentBlueprintPart===cluster.id?'selected':'')} onClick={()=>{if(cluster.id==='1.1'){onBlueprint();if(!isOpen('cluster-1.1'))toggle('cluster-1.1')}else onCluster(cluster.id)}}>
              <span className="tree-cluster-id">{cluster.id}</span><span>{cluster.title}</span>
            </button>
          </div>
          {cluster.id==='1.1'&&isOpen('cluster-1.1')&&<div role="group" className="tree-children">
            <div className="tree-node"><span className="tree-toggle-placeholder"/><button className={'tree-text tree-overview '+(currentView==='blueprint'?'selected':'')} onClick={onBlueprint}><Layers size={13}/> Blueprint overview</button></div>
            {blueprint.chapters.map(chapter => <div key={chapter.id} role="treeitem" aria-expanded={isOpen('chapter-'+chapter.id)} className="tree-branch tree-chapter">
              <div className="tree-node">
                <button className="tree-toggle" aria-label={(isOpen('chapter-'+chapter.id)?'Collapse':'Expand')+' '+chapter.id} aria-expanded={isOpen('chapter-'+chapter.id)} onClick={()=>toggle('chapter-'+chapter.id)}>{isOpen('chapter-'+chapter.id)?<ChevronDown size={14}/>:<ChevronRight size={14}/>}</button>
                <button className="tree-text" onClick={()=>{onBlueprintPart(chapterPart(chapter.id));if(!isOpen('chapter-'+chapter.id))toggle('chapter-'+chapter.id)}}><span className="tree-chapter-id">{chapter.id}</span>{chapter.title}</button>
              </div>
              {isOpen('chapter-'+chapter.id)&&<div role="group" className="tree-children">
                {chapter.parts.map(partId=>{
                  const part=blueprint.parts.find(p=>p.id===partId)!;
                  const available=part.status==='available';
                  const currentLesson=partId==='1.1.5'?'lesson115':partId==='1.1.4'?'lesson114':partId==='1.1.3'?'lesson113':partId==='1.1.2'?'lesson112':'lesson111';
                  const partSections=partId==='1.1.5'?lesson115Sections:partId==='1.1.4'?lesson114Sections:partId==='1.1.3'?lesson113Sections:partId==='1.1.2'?lesson112Sections:lesson111Sections;
                  return <div role="treeitem" aria-expanded={available?isOpen('part-'+partId):undefined} key={partId} className="tree-branch tree-part">
                    <div className="tree-node">
                      {available?<button className="tree-toggle" aria-label={(isOpen('part-'+partId)?'Collapse':'Expand')+' Part '+partId+' sections'} aria-expanded={isOpen('part-'+partId)} onClick={()=>toggle('part-'+partId)}>{isOpen('part-'+partId)?<ChevronDown size={13}/>:<ChevronRight size={13}/>}</button>:<span className="tree-toggle-placeholder"/>}
                      <button className={'tree-text tree-part-name '+(currentView===currentLesson&&available||currentView==='blueprint'&&currentBlueprintPart===partId?'selected':'')} onClick={()=>available?(partId==='1.1.5'?onLesson115():partId==='1.1.4'?onLesson114():partId==='1.1.3'?onLesson113():partId==='1.1.2'?onLesson112():onLesson()):onBlueprintPart(partId)}>
                        <span className="tree-part-id">{partId}</span><span>{part.title}</span>{available?<CheckCircle2 aria-label="Lesson available" size={13} className="tree-ready"/>:<Circle aria-label="Planned part" size={10} className="tree-planned"/>}
                      </button>
                    </div>
                    {available&&isOpen('part-'+partId)&&<div role="group" className="tree-children tree-section-group">
                      <div className="tree-sections-caption"><BookOpenText size={12}/> Read by section</div>
                      {partSections.map(section=><button key={section.id} className={'tree-text tree-section '+(currentView===currentLesson&&currentLessonSection===section.id?'selected':'')} onClick={()=>onLessonSection(section.id)}><span className="tree-section-number">{section.number===0?'•':String(section.number).padStart(2,'0')}</span>{section.title}</button>)}
                    </div>}
                  </div>;
                })}
              </div>}
            </div>)}
          </div>}
        </div>)}
      </div>}
    </div>)}
    <div className="tree-legend"><span><CheckCircle2 size={13}/> Lesson available</span><span><Circle size={11}/> Blueprint only</span></div>
  </div>;
}
