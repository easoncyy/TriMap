'use client';
import {BaseEdge,getStraightPath,useInternalNode,type EdgeProps} from '@xyflow/react';
import {opticalOffset} from '@/lib/orbit';



function center(node:NonNullable<ReturnType<typeof useInternalNode>>){
 const p=node.internals.positionAbsolute;
 const offset=opticalOffset(node.type);
 return {x:p.x+offset.x,y:p.y+offset.y};
}

export default function SpectralEdge({id,source,target,data}:EdgeProps){
 const from=useInternalNode(source),to=useInternalNode(target);
 if(!from||!to)return null;
 const a=center(from),b=center(to);
 const [path]=getStraightPath({sourceX:a.x,sourceY:a.y,targetX:b.x,targetY:b.y});
 const active=!!data?.active;
 return <BaseEdge id={id} path={path} interactionWidth={16} style={{
  stroke:active?'#ffdc9c':data?.near?'#abdaff':'#81ace0',
  opacity:active?1:data?.near?.86:.55,strokeLinecap:'round'
 }}/>;
}
