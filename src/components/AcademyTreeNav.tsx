import { useEffect, useState } from 'react';
import { BookOpenText, CheckCircle2, ChevronDown, ChevronRight, Circle, Layers, ListTree } from 'lucide-react';
import { roadmap } from '../roadmap';
import blueprint from '../data/cluster11Blueprint.json';
import {getLesson, lessons} from '../lessonRegistry';

type Props = {
  currentView: string;
  currentBlueprintPart: string;
  currentLessonSection: string;
  searchQuery: string;
  onSearchClear: () => void;
  onPhase: (phase: number) => void;
  onCluster: (cluster: string) => void;
  onBlueprint: () => void;
  onBlueprintPart: (part: string) => void;
  onLessonPart: (partId:string) => void;
  onLessonSection: (section: string) => void;
};

const chapterPart = (chapter: string) => blueprint.chapters.find(c => c.id === chapter)?.parts[0] ?? '1.1.1';

type SearchHit = {
  key: string;
  kind: 'phase'|'cluster'|'chapter'|'part'|'section';
  id: string;
  title: string;
  context: string;
  partId?: string;
  available?: boolean;
};
// This index reuses the roadmap, blueprint and canonical lesson registry; it does not duplicate curriculum status.
const courseSearchIndex:SearchHit[] = [
  ...roadmap.phases.flatMap(phase => [
    {key:'phase-'+phase.id,kind:'phase' as const,id:String(phase.id),title:phase.title,context:'Phase '+phase.id},
    ...phase.clusters.map(cluster=>({key:'cluster-'+cluster.id,kind:'cluster' as const,id:cluster.id,title:cluster.title,context:'Phase '+phase.id}))
  ]),
  ...blueprint.chapters.map(chapter=>({key:'chapter-'+chapter.id,kind:'chapter' as const,id:chapter.id,title:chapter.title,context:'Cluster 1.1 · Chapter '+chapter.id})),
  ...blueprint.parts.map(part=>({
    key:'part-'+part.id,kind:'part' as const,id:part.id,title:part.title,
    context:'Chapter '+part.chapter+' · '+(getLesson(part.id)?'Lesson available':'Blueprint only'),
    available:Boolean(getLesson(part.id))
  })),
  ...lessons.flatMap(lesson=>lesson.sections.map(section=>({
    key:section.id,kind:'section' as const,id:section.id,title:section.title,
    context:'Part '+lesson.partId+' · Section '+(section.number===0?'Overview':section.number),
    partId:lesson.partId,available:true
  })))
];

export default function AcademyTreeNav({
  currentView, currentBlueprintPart, currentLessonSection, searchQuery, onSearchClear,
  onPhase, onCluster, onBlueprint, onBlueprintPart, onLessonPart, onLessonSection
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'phase-1': true,
    'cluster-1.1': true,
    'chapter-C01': true,
    ...Object.fromEntries(lessons.map(x=>['part-'+x.partId,x.partId==='1.1.1']))
  });
  const isOpen = (key: string) => Boolean(expanded[key]);
  const toggle = (key: string) => setExpanded(previous => ({ ...previous, [key]: !previous[key] }));
  const currentLesson=lessons.find(lesson=>lesson.view===currentView);
  const activePartId=currentLesson?.partId ?? currentBlueprintPart;
  const activePart=blueprint.parts.find(part=>part.id===activePartId);
  const revealKeys=()=>({
    'phase-1':true,
    'cluster-1.1':true,
    ...(activePart?{['chapter-'+activePart.chapter]:true}:{}),
    ...(currentLesson?{['part-'+currentLesson.partId]:true}:{})
  });
  // Keep the location of the selected lesson visible when navigating from other Academy surfaces.
  useEffect(()=>{
    if(!currentLesson)return;
    setExpanded(previous=>({
      ...previous,'phase-1':true,'cluster-1.1':true,
      ['chapter-'+currentLesson.chapter]:true
    }));
  },[currentLesson]);

  const revealCurrent=()=>{
    setExpanded(revealKeys());
    window.requestAnimationFrame(()=>{
      const selected=document.querySelector('.academy-tree .tree-section.selected, .academy-tree .tree-part-name.selected');
      selected?.scrollIntoView({block:'nearest',behavior:'smooth'});
    });
  };
  const find=searchQuery.trim().toLocaleLowerCase();
  const hits=find?courseSearchIndex.filter(hit=>[
    hit.id,hit.title,hit.context,hit.partId??''
  ].join(' ').toLocaleLowerCase().includes(find)).sort((a,b)=>{
    const score=(h:SearchHit)=>h.id.toLowerCase()===find?0:h.id.toLowerCase().startsWith(find)?1:h.title.toLowerCase().startsWith(find)?2:h.kind==='part'?3:h.kind==='section'?4:5;
    return score(a)-score(b);
  }):[];
  const jumpTo=(hit:SearchHit)=>{
    onSearchClear();
    if(hit.kind==='phase'){onPhase(Number(hit.id));setExpanded(previous=>({...previous,['phase-'+hit.id]:true}));return;}
    if(hit.kind==='cluster'){
      setExpanded(previous=>({...previous,'phase-1':true,'cluster-1.1':true}));
      if(hit.id==='1.1')onBlueprint();else onCluster(hit.id);
      return;
    }
    if(hit.kind==='chapter'){
      setExpanded(previous=>({...previous,'phase-1':true,'cluster-1.1':true,['chapter-'+hit.id]:true}));
      onBlueprintPart(chapterPart(hit.id));return;
    }
    const partId=hit.kind==='section'?hit.partId!:hit.id;
    const part=blueprint.parts.find(item=>item.id===partId);
    if(part)setExpanded(previous=>({
      ...previous,'phase-1':true,'cluster-1.1':true,['chapter-'+part.chapter]:true,
      ...(hit.kind==='section'?{['part-'+partId]:true}:{})
    }));
    if(hit.kind==='section')onLessonSection(hit.id);
    else if(hit.available)onLessonPart(partId);
    else onBlueprintPart(partId);
  };

  return <div className="academy-tree" role="tree" aria-label="Course phase, cluster, chapter and part navigation">
    <div className="tree-toolbar">
      <div className="tree-heading"><ListTree size={16}/> <strong>Course contents</strong><span>{lessons.length} lessons</span></div>
      <div className="tree-actions">
        <button type="button" onClick={()=>setExpanded({})} aria-label="Collapse all course branches">Collapse all</button>
        <button type="button" onClick={revealCurrent} aria-label="Reveal current lesson in course contents">Show current</button>
      </div>
    </div>
    {find?<div className="tree-search-results" role="group" aria-label="Course search results">
      <div className="tree-search-count">{hits.length} matching topics{hits.length>65?' · first 65 shown':''}</div>
      {hits.slice(0,65).map(hit=><button key={hit.key} type="button" className="tree-search-result" onClick={()=>jumpTo(hit)}>
        <span className="tree-search-kind">{hit.kind==='section'?'Section':hit.kind==='part'?'Part':hit.kind==='chapter'?'Chapter':hit.kind==='cluster'?'Cluster':'Phase'}</span>
        <span className="tree-search-result-copy"><strong>{hit.title}</strong><small>{hit.context}</small></span>
        <ChevronRight size={14} aria-hidden="true"/>
      </button>)}
      {!hits.length&&<p className="tree-no-results">No course content matches. Try a part number, chapter or lesson concept.</p>}
    </div>:<>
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
                  const lesson=getLesson(partId);
                  const available=Boolean(lesson);
                  const currentLesson=lesson?.view;
                  const partSections=lesson?.sections ?? [];
                  return <div role="treeitem" aria-expanded={available?isOpen('part-'+partId):undefined} key={partId} className="tree-branch tree-part">
                    <div className="tree-node">
                      {available?<button className="tree-toggle" aria-label={(isOpen('part-'+partId)?'Collapse':'Expand')+' Part '+partId+' sections'} aria-expanded={isOpen('part-'+partId)} onClick={()=>toggle('part-'+partId)}>{isOpen('part-'+partId)?<ChevronDown size={13}/>:<ChevronRight size={13}/>}</button>:<span className="tree-toggle-placeholder"/>}
                      <button className={'tree-text tree-part-name '+(currentView===currentLesson&&available||currentView==='blueprint'&&currentBlueprintPart===partId?'selected':'')} onClick={()=>available?onLessonPart(partId):onBlueprintPart(partId)}>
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
    </>}
  </div>;
}
