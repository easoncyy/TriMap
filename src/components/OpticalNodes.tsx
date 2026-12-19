'use client';
import {Handle,Position,type NodeProps} from '@xyflow/react';


export function KnowledgeStar({root,id}:{root:boolean;id:string}){
 // Stable apparent magnitude and temperature for each star.
 const seed=Array.from(id).reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,17);
 const tone=root?'#ffda9a':['#b4d5ff','#ffe2c3','#a4c8ff','#fff5e6','#cee5ff'][seed%5];
 return <span className="stellar-disc" style={{'--temperature':tone,'--magnitude':root?1.6:.68+(seed%13)/24} as React.CSSProperties}/>;
}

export function KnowledgePrism({id,data,selected}:NodeProps){
 const color=String(data.color),root=!!data.lightSource;
 return <div className={`knowledge-node optical-node ${selected?'selected':''} ${root?'light-source':''}`} data-lens={String(data.lens)} style={{'--node-color':color,'--orbit-delay':-(String(data.id).split('').reduce((sum,c)=>sum+c.charCodeAt(0),0)%113)/10+'s'} as React.CSSProperties}>
 <Handle type="target" position={Position.Left}/>
 <div className="prism-shape" style={{transform:`scale(${Number(data.orbitScale??1)})`}} aria-hidden="true"><KnowledgeStar root={root} id={id}/>
 </div>
 <div className="graph-label"><strong>{String(data.title)}</strong><span className="node-kind">{root?'光源':String(data.kind)} · {String(data.dimension)}{data.contextAnchor?' · 探索锚点':''}</span></div><Handle type="source" position={Position.Right}/></div>;
}

export function RoutingMirror({data,selected}:NodeProps){
 return <div className={`routing-mirror ${selected?'selected':''} ${data.folded?'is-folded':''}`}>
  <Handle type="target" position={Position.Left} isConnectable={false}/>
  <svg viewBox="0 0 76 76" className="mirror-shape" style={{transform:`scale(${Number(data.orbitScale??1)})`}} aria-hidden="true">
   <path d="M38 28 48 38 38 48 28 38Z" fill="#0c1723" stroke="currentColor" strokeWidth="2"/>
   <circle cx="38" cy="38" r={data.folded?4:2} fill="currentColor"/>
  </svg>
  {typeof data.onToggle==='function'&&<button type="button" className="mirror-fold nodrag nopan" aria-expanded={!data.folded} aria-label={`${data.folded?'展开':'折叠'}关系：${String(data.title)}`} data-hint={data.folded?`展开：${String(data.targetTitle||'下一层知识')}`:'折叠这条关系的下游'} onClick={event=>{event.stopPropagation();(data.onToggle as ()=>void)();}}>
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2L29 16 16 30 3 16Z" fill="#0b1820" stroke="#b4a483"/><path d="M16 5L26.5 16 16 27 5.5 16Z" fill="none" stroke="#586873" strokeDasharray="2 6"/><path d="M11 16H21" stroke="#f8e7c6" strokeWidth="1.6"/>{!!data.folded&&<path d="M16 11V21" stroke="#f8e7c6" strokeWidth="1.6"/>}<circle cx="16" cy="3" r="1.6" fill="#fff1d4"/></svg>
   </button>}
  <div className="graph-label"><span className="mirror-relation-name">{String(data.title)}</span>
  {!!data.preview&&<small>目标预览 · 未发布</small>}</div>
  <Handle type="source" position={Position.Right} isConnectable={selected} isConnectableStart={selected}/>
 </div>;
}
