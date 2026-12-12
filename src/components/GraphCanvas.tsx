'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {PlanetaryOrbits} from './optical/PlanetaryOrbits';
import {mountNightSky} from './optical/night-sky';
import {orbitStones,type GlassAnchor} from './optical/orbit-glass';
import {createPrismSurface} from './optical/prism-surface';
import {Plus,Minus,Pause,Play,Orbit,RotateCcw} from 'lucide-react';
import {locateCamera,restoreCamera,type CameraSnapshot,type RevealRequest} from '@/lib/exploration-navigation';
import {placeLabelWithin,type Box,type Segment} from '@/lib/label-placement';
import {ReactFlow,Controls,ControlButton,useNodesState,type Viewport,type ReactFlowProps,type ReactFlowInstance,type Node,type NodeChange} from '@xyflow/react';

import {labelScale,zoomAround,zoomStop} from '@/lib/graph-zoom';
import {wrapOrbit,fullTurn,projectOrbit,opticalOffset} from '@/lib/orbit';
import {mirrorAngle,type Point} from '@/lib/optics';
import {bindOrbitInput} from './orbit-input';

type Props=ReactFlowProps&{motion:{still:boolean;locked:boolean;toggle:()=>void};active?:boolean;orbitAngle?:number;onOrbitCommit?:(angle:number)=>void;fitScope:string;reveal?:RevealRequest|null;onRevealHandled?:(epoch:number)=>void;onViewChange?:(snapshot:CameraSnapshot)=>void};
// Keep the cloud legible in fitted, sparse maps without obscuring close-up nodes.
// Only its visual scale is normalized; pointer position remains synchronous.
const cursorCloudScale=(zoom:number)=>Math.max(.28,Math.min(.72,.7*Math.sqrt(Math.max(0,zoom))));
/** React Flow owns geometry. Labels/leaders are disposable screen-space presentation. */
export default function GraphCanvas({motion,nodes:incoming=[],active=true,orbitAngle,onOrbitCommit,fitScope,reveal,onRevealHandled,onViewChange,...props}:Props){
 const [nodes,setNodes,onNodesChange]=useNodesState(incoming);
 const container=useRef<HTMLDivElement>(null),leaders=useRef<SVGSVGElement>(null);
 const [instance,setInstance]=useState<ReactFlowInstance|null>(null);
 const skyPaused=motion.still;
 const [hiddenLabels,setHiddenLabels]=useState(0);
 const dragging=useRef<string|null>(null),hovered=useRef<string|null>(null);
 const labelFrame=useRef(0),fitted=useRef(false),autoFit=useRef(true);
 const lastReveal=useRef<number|null>(null);
 const rayEndpoints=useRef(new WeakMap<SVGPathElement,{d:string;a:DOMPoint;b:DOMPoint}>());
 const pendingReveal=useRef(reveal);pendingReveal.current=reveal;
 const viewCallback=useRef(onViewChange);viewCallback.current=onViewChange;
 function publishView(){const host=container.current;if(host&&instance)viewCallback.current?.({viewport:instance.getViewport(),width:host.clientWidth,height:host.clientHeight});}
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const minZoom=props.minZoom??.02,maxZoom=props.maxZoom??1.8;
 const snapFrame=useRef(0),snapTarget=useRef<number|null>(null);
 const pinchPoint=useRef<{x:number;y:number}|null>(null);
 const startZoom=useRef(1),pinching=useRef(false);
 function stopSnap(){
  cancelAnimationFrame(snapFrame.current);
  if(snapTarget.current!==null)settleCamera();
  snapTarget.current=null;
  pinchPoint.current=null;
 }
 function moveToStop(point:{x:number;y:number},direction:-1|0|1=0){
  if(!instance)return;
  const view=instance.getViewport();
  const target=zoomStop(direction?(snapTarget.current??view.zoom):view.zoom,minZoom,maxZoom,direction);
  stopSnap();
  if(Math.abs(target-view.zoom)<1e-8)return;
  autoFit.current=false;
  const apply=(zoom:number)=>{void instance.setViewport(zoomAround(view,zoom,point));};
  if(reduced()){apply(target);return;}
  snapTarget.current=target;
  const start=performance.now();
  function tick(now:number){
   const t=Math.max(0,Math.min(1,(now-start)/120));
   apply(t===1?target:view.zoom*(target/view.zoom)**(1-(1-t)**3));
   if(t<1)snapFrame.current=requestAnimationFrame(tick);
   else snapTarget.current=null;
  }
  snapFrame.current=requestAnimationFrame(tick);
 }
 function stepZoom(direction:-1|1){
  const host=container.current;
  if(host)moveToStop({x:host.clientWidth/2,y:host.clientHeight/2},direction);
 }
 const canceledDrag=useRef<string|null>(null),originalPosition=useRef<Point|null>(null);
 const orbitEnabled=orbitAngle!==undefined;
 const [angle,setAngle]=useState(orbitAngle??0);
 const angleRef=useRef(orbitAngle??0),orbitFrame=useRef(0),turning=useRef(false);
 const sliderTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const commit=useRef(onOrbitCommit);
 useLayoutEffect(()=>{commit.current=onOrbitCommit;},[onOrbitCommit]);
 useLayoutEffect(()=>{angleRef.current=orbitAngle??0;setAngle(orbitAngle??0);},[orbitAngle]);
 const source=incoming.find(n=>n.data.lightSource);
 const prismCenter=opticalOffset('spectral');
 const pivotX=(source?.position.x??0)+prismCenter.x,pivotY=(source?.position.y??0)+prismCenter.y;
 const pivot=useMemo(()=>({x:pivotX,y:pivotY}),[pivotX,pivotY]);
 // React Flow preserves the identity of unchanged nodes during a drag. Keep that
 // property through projection, including mirrors whose beam angle did not move.
 const projection=useMemo(()=>({
  nodes:new WeakMap<Node,{node:Node;center:Point}>(),
  mirrors:new WeakMap<Node,Node>(),
 }),[pivot,angle]);
 const endpoints=useMemo(()=>{
  const sources=new Map<string,string>(),targets=new Map<string,string>();
  for(const edge of props.edges??[]){sources.set(edge.target,edge.source);targets.set(edge.source,edge.target);}
  return {sources,targets};
 },[props.edges]);
 const projected=useMemo(()=>{
  if(!orbitEnabled||angle===0)return nodes;
  const centers=new Map<string,Point>();
  const result=nodes.map(n=>{
   const cached=projection.nodes.get(n);
   if(cached){centers.set(n.id,cached.center);return cached.node;}
   const offset=opticalOffset(n.type);
   const center={x:n.position.x+offset.x,y:n.position.y+offset.y};
   const p=n.data.lightSource?{...center,scale:1,depth:0}:projectOrbit(center,pivot,angle);
   centers.set(n.id,p);
   const node={...n,position:{x:p.x-offset.x,y:p.y-offset.y},zIndex:Math.round(500+450*Math.tanh(p.depth/1000)),data:{...n.data,orbitScale:p.scale}};
   projection.nodes.set(n,{node,center:p});
   return node;
  });
  const {sources,targets}=endpoints;
  return result.map(n=>{
   if(n.type!=='mirror')return n;
   const a=centers.get(sources.get(n.id)??''),b=centers.get(targets.get(n.id)??'');
   if(!a||!b)return n;
   const tilt=mirrorAngle(a,centers.get(n.id)!,b);
   const cached=projection.mirrors.get(n);
   if(cached?.data.angle===tilt)return cached;
   const mirror={...n,data:{...n.data,angle:tilt}};
   projection.mirrors.set(n,mirror);
   return mirror;
  });
 },[nodes,pivot,angle,endpoints,projection,orbitEnabled]);
 function layoutPoint(id:string,type:string|undefined,position:Point){
  if(!orbitEnabled||angleRef.current===0||id===source?.id)return position;
  const offset=opticalOffset(type);
  const p=projectOrbit({x:position.x+offset.x,y:position.y+offset.y},pivot,-angleRef.current);
  return {x:p.x-offset.x,y:p.y-offset.y};
 }
 function beginTurn(){
  if(turning.current)return;
  stopSnap();inCameraMotion.current=false;
  turning.current=true;autoFit.current=false;
  if(container.current)container.current.dataset.turning='true';
 }
 function turn(delta:number){
  if(!delta)return;
  beginTurn();
  angleRef.current=wrapOrbit(angleRef.current+delta);
  if(!orbitFrame.current)orbitFrame.current=requestAnimationFrame(()=>{orbitFrame.current=0;setAngle(angleRef.current);});
 }
 function finishTurn(){
  if(!turning.current)return;
  clearTimeout(sliderTimer.current);
  turning.current=false;
  if(container.current)delete container.current.dataset.turning;
  cancelAnimationFrame(orbitFrame.current);orbitFrame.current=0;
  setAngle(angleRef.current);commit.current?.(angleRef.current);latestDraw.current();
 }
 useEffect(()=>{
  if(!active||!orbitEnabled||!container.current||!instance)return;
  const interruptDrag=()=>{
   const id=dragging.current,position=originalPosition.current;
   if(!id||!position)return;
   canceledDrag.current=id;dragging.current=null;
   setNodes(ns=>ns.map(n=>n.id===id?{...n,position,dragging:false}:n));
  };
  const unbind=bindOrbitInput(container.current,instance,minZoom,maxZoom,turn,finishTurn,
   ()=>{pinching.current=true;autoFit.current=false;},
   ()=>{stopSnap();interruptDrag();},
   (point,snap)=>{
    pinching.current=false;
    // Preserve the exact gesture endpoint.
    if(snapTarget.current===null){settleCamera();publishView();}
   });
  return ()=>{unbind();stopSnap();clearTimeout(sliderTimer.current);cancelAnimationFrame(orbitFrame.current);orbitFrame.current=0;pinching.current=false;};
 },[active,instance,minZoom,maxZoom,orbitEnabled]);
 const latestDraw=useRef(()=>{});
 // Hover changes the glass illumination only. Reprioritizing collision placement
 // under the pointer moves its own hit target and can create an enter/leave loop.
 function followHover(id:string|null){
  if(hovered.current===id)return;
  hovered.current=id;
  surface.current?.illuminate(id);
 }
 const glassCanvas=useRef<HTMLCanvasElement|null>(null);
 const cloudSize=useRef<HTMLSpanElement>(null);
 const paintedCamera=useRef<Viewport|null>(null);
 const visibleLabels=useRef<HTMLElement[]>([]);
 const trackedZoom=useRef(0);
 const labelAnimations=useRef(new Set<Animation>());
 function stopLabelMotion(){
  for(const animation of labelAnimations.current)animation.cancel();
  labelAnimations.current.clear();
 }
 const canvasSize=useRef({width:0,height:0});
 const cameraSettle=useRef<ReturnType<typeof setTimeout>|null>(null);
 function settleCamera(){
  if(cameraSettle.current)clearTimeout(cameraSettle.current);
  cameraSettle.current=setTimeout(()=>{
   inCameraMotion.current=false;
   latestDraw.current();
  },160);
 }
 useEffect(()=>()=>{stopLabelMotion();if(cameraSettle.current)clearTimeout(cameraSettle.current);},[]);
 const inCameraMotion=useRef(false);
 function followCamera(view:Viewport){
  const base=paintedCamera.current,host=container.current;
  if(cloudSize.current)cloudSize.current.style.transform=`scale(${cursorCloudScale(view.zoom)})`;
  if(!base||!host)return;
  if(!host.classList.contains('camera-travel'))host.classList.add('camera-travel');
  stopLabelMotion();
  // Use the same continuous text scale during camera travel and settled placement.
  // Only labels that were placed at the last settled view need tracking.
  if(trackedZoom.current!==view.zoom){
   const transform=`translateX(-50%) scale(${labelScale(view.zoom)})`;
   for(const label of visibleLabels.current)label.style.transform=transform;
   trackedZoom.current=view.zoom;
  }
  const scale=view.zoom/base.zoom,x=view.x-base.x*scale,y=view.y-base.y*scale;
  const transform=`translate3d(${x}px,${y}px,0) scale(${scale})`;
  if(glassCanvas.current)glassCanvas.current.style.transform=transform;
  if(leaders.current)leaders.current.style.transform=transform;
  // Beyond the captured part of the sky, the graph's own vector bodies follow the camera.
  host.classList.toggle('beyond-glass',Math.abs(x)>canvasSize.current.width*.35||Math.abs(y)>canvasSize.current.height*.35||scale<.66||scale>1.6);
 }
 const glassAnchors=useRef(new Map<string,GlassAnchor>());
 const measuredZoom=useRef(0);
 const surface=useRef<ReturnType<typeof createPrismSurface>|null>(null);
 function arrangeLabels(){
  if(dragging.current||inCameraMotion.current)return;
  cancelAnimationFrame(labelFrame.current);
  labelFrame.current=requestAnimationFrame(()=>{
   const host=container.current;if(!host||host.inert||!instance)return;
   if(inCameraMotion.current||dragging.current)return;
   const view=instance.getViewport(),zoom=view.zoom;
   if(turning.current&&zoom===measuredZoom.current){
    const stones=orbitStones(projected,glassAnchors.current,view);
    if(stones){
     const {width,height}=canvasSize.current;
     surface.current?.draw(width,height,stones);
     return;
    }
   }
   if(cloudSize.current)cloudSize.current.style.transform=`scale(${cursorCloudScale(zoom)})`;
   // Only animate the final change of collision slot after zoom. Stop before
   // the next measurement so an in-flight offset can never distort the solver.
   stopLabelMotion();
   const easeLabels=paintedCamera.current && paintedCamera.current.zoom!==zoom && !motion.still && !reduced();
   const previousOffsets=new Map<HTMLElement,string>();
   if(easeLabels)for(const el of visibleLabels.current)previousOffsets.set(el,el.style.translate);
   paintedCamera.current=view;
   for(const label of visibleLabels.current)label.style.removeProperty('transform');
   trackedZoom.current=zoom;
   if(glassCanvas.current)glassCanvas.current.style.transform='';
   if(leaders.current)leaders.current.style.transform='';
   host.classList.remove('beyond-glass','dragging-object','camera-travel');
   host.style.setProperty('--label-scale',String(1/zoom));
   host.style.setProperty('--label-text-scale',String(labelScale(zoom)));
   host.dataset.overview=String(zoom<.4);host.dataset.detail=String(zoom>=.65);
   host.querySelectorAll<HTMLElement>('.react-flow__node').forEach(owner=>{owner.dataset.labelPriority=String(owner.classList.contains('selected'));});
   const labels=Array.from(host.querySelectorAll<HTMLElement>('.graph-label'));
   // Measure every label at its native anchor, independent of the previous camera.
   for(const label of labels)label.style.removeProperty('translate');
   const outer=host.getBoundingClientRect();
   canvasSize.current={width:outer.width,height:outer.height};
   const rect=(el:Element):Box=>{const r=el.getBoundingClientRect();return {x:r.x-outer.x,y:r.y-outer.y,width:r.width,height:r.height};};
   const bounds={x:12,y:12,width:Math.max(0,outer.width-24),height:Math.max(0,outer.height-64)};
   const controlBoxes=Array.from(host.querySelectorAll('.orbit-control,.react-flow__controls,.overview-note')).map(rect);
   const lines:Segment[]=[];
   host.querySelectorAll<SVGPathElement>('.react-flow__edge-path').forEach(path=>{
    const d=path.getAttribute('d')||'';
    let endpoints=rayEndpoints.current.get(path);
    if(!endpoints||endpoints.d!==d){
     endpoints={d,a:path.getPointAtLength(0),b:path.getPointAtLength(path.getTotalLength())};
     rayEndpoints.current.set(path,endpoints);
    }
    const {a,b}=endpoints;
    lines.push({a:{x:view.x+a.x*zoom,y:view.y+a.y*zoom},b:{x:view.x+b.x*zoom,y:view.y+b.y*zoom}});
   });
   const measured=labels.map(el=>{
    const owner=el.closest<HTMLElement>('.react-flow__node')!;
    const shape=owner.querySelector('.prism-shape,.mirror-shape')!;
    const priority=owner.dataset.labelPriority==='true';
    const box=rect(el);
    // WebKit rounds transformed DOMRects; remove subpixel noise before the
    // discrete placement search chooses which side of a neighbouring label to use.
    box.x=Math.round(box.x*16)/16;box.y=Math.round(box.y*16)/16;
    return {el,rank:owner.classList.contains('selected')?2:priority?1:0,owner:owner.dataset.id!,path:owner.classList.contains('navigation-mirror'),box,shape:rect(shape),priority,mirror:owner.classList.contains('react-flow__node-mirror')};
   }).sort((a,b)=>b.rank-a.rank||Number(a.mirror)-Number(b.mirror));
   // Project the material using the same measured screen rectangles as the labels.
   // React Flow remains the sole owner of node coordinates, hit targets and camera.
   const bodies=new Map(measured.map(item=>[item.owner,item]));
   const beams=new Map<string,{mirror:typeof measured[number];active:boolean}>();
   for(const edge of props.edges||[]){
    const from=bodies.get(edge.source),to=bodies.get(edge.target);
    if(!from||!to||from.mirror===to.mirror)continue;
    const [stone,mirror]=from.mirror?[to,from]:[from,to];
    const active=mirror.rank===2 || !!edge.data?.active;
    if(active||!beams.has(stone.owner))beams.set(stone.owner,{mirror,active});
   }
   const anchors=new Map<string,GlassAnchor>();
   const stones=[];
   for(const item of measured){
    const {x,y,width,height}=item.shape;
    const beam=beams.get(item.owner),mirror=beam?.mirror.shape;
    const material=item.mirror?undefined:{lens:item.el.parentElement?.dataset.lens,focused:item.rank===2,energy:beam?.active?1:item.rank===2?.48:.12};
    if(material){
     const light=mirror?{x:mirror.x+mirror.width/2-x-width/2,y:y+height/2-mirror.y-mirror.height/2}:{x:-.85,y:.45};
     stones.push({...material,id:item.owner,x,y,span:width,light});
    }
    const node=instance.getInternalNode(item.owner);
    if(node){
     const position=node.internals.positionAbsolute;
     anchors.set(item.owner,{
      offset:{x:(x+width/2-view.x)/zoom-position.x,y:(y+height/2-view.y)/zoom-position.y},
      span:width/zoom/Number(node.data.orbitScale??1),mirrorId:beam?.mirror.owner,material,
     });
    }
   }
   glassAnchors.current=anchors;measuredZoom.current=zoom;
   surface.current?.draw(outer.width,outer.height,stones);
   if(turning.current)return;
   const obstacles=measured.map(item=>item.shape).concat(controlBoxes);
   const peerShapes=[measured.filter(item=>!item.mirror).map(item=>item.shape),measured.filter(item=>item.mirror).map(item=>item.shape)];

   let hidden=0;const leaderLines:Array<Segment&{owner:string;priority:boolean}>=[];
   const placed=measured.map(item=>{
    const {box,shape,priority}=item;
    const onScreen=shape.x+shape.width>=0&&shape.y+shape.height>=0&&shape.x<=outer.width&&shape.y<=outer.height;
    const eligible=onScreen&&(!item.mirror||zoom>=.4||priority||item.path);
    // Start below the visible glass, even when its apparent size is compensated for zoom.
    const anchor={...box,x:shape.x+(shape.width-box.width)/2,y:shape.y+shape.height+6};
    const above={...anchor,y:shape.y-box.height-8};
    let result=eligible?placeLabelWithin(anchor,obstacles,lines,bounds,0,{owner:shape,peers:peerShapes[Number(item.mirror)]}):null;
    // Near the bottom edge, a label below its prism can hit the overview note.
    // Try the other side of the same prism before treating its title as optional.
    if(eligible&&!result){
     result=placeLabelWithin(above,obstacles,lines,bounds,0,{owner:shape,peers:peerShapes[0]});
    }
    // A draggable mirror can sit just below a recently moved prism. Use the
    // free space on either side before allowing a priority label to cover it.
    if(eligible&&!result&&(priority||(!item.mirror&&zoom<.4))){
     const reach=priority?144:32;
     const owner=priority?undefined:{owner:shape,peers:peerShapes[0]};
     result=placeLabelWithin(anchor,obstacles,lines,bounds,reach,owner);
     if(!result)result=placeLabelWithin(above,obstacles,lines,bounds,reach,owner);
    }
    // Selected/focused text wins over the optional labels, never over the zoom controls.
    if(eligible&&priority&&!result){
     const protectedShapes=measured.filter(n=>n.mirror||n.owner===item.owner).map(n=>n.shape);
     result=placeLabelWithin(anchor,[...controlBoxes,...protectedShapes],[],bounds,144)
       ??placeLabelWithin(anchor,controlBoxes,[],bounds,96);
    }
    if(!result){if(onScreen)hidden++;return {...item,result:null};}
    obstacles.push(result);
    if(Math.hypot(result.x-box.x,result.y-box.y)>12||priority){
     const a={x:shape.x+shape.width/2,y:shape.y+shape.height/2};
     const b={x:Math.max(result.x,Math.min(a.x,result.x+result.width)),y:Math.max(result.y,Math.min(a.y,result.y+result.height))};
     const dx=b.x-a.x,dy=b.y-a.y;
     const t=Math.min(1,1/Math.max(Math.abs(dx)/(shape.width/2||1),Math.abs(dy)/(shape.height/2||1)));
     leaderLines.push({a:{x:a.x+dx*t,y:a.y+dy*t},b,owner:item.owner,priority});
    }
    return {...item,result};
   });
   visibleLabels.current=placed.filter(item=>item.result).map(item=>item.el);
   placed.forEach(({el,box,result})=>{
    el.style.visibility=result?'visible':'hidden';
    el.dataset.placed=String(!!result);
    if(!result){el.style.removeProperty('translate');return;}
    const x=(result.x-box.x)/zoom,y=(result.y-box.y)/zoom;
    el.style.translate=`${x}px ${y}px`;
    const previous=previousOffsets.get(el);
    if(previous && previous!==el.style.translate){
     const [ox,oy]=previous.split(' ').map(parseFloat);
     if(Math.hypot(ox-x,oy-y)*zoom<1)return;
     const shift=el.animate([{translate:previous},{translate:el.style.translate}],{duration:110,easing:'ease-out'});
     labelAnimations.current.add(shift);
     shift.onfinish=()=>labelAnimations.current.delete(shift);
    }
   });
   if(leaders.current){
    leaders.current.replaceChildren(...leaderLines.map(({a,b,owner,priority})=>{const line=document.createElementNS('http://www.w3.org/2000/svg','line');for(const [key,value] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(key,String(value));line.dataset.owner=owner;line.classList.toggle('priority-leader',priority);return line;}));
   }
   setHiddenLabels(previous=>previous===hidden?previous:hidden);
  });
 }
 latestDraw.current=arrangeLabels;
 const hasOverviewNote=hiddenLabels>0;
 useEffect(()=>{
  const note=container.current?.querySelector('.overview-note');
  if(!note)return;
  const observer=new ResizeObserver(()=>latestDraw.current());
  observer.observe(note);
  return()=>observer.disconnect();
 },[hasOverviewNote]);
 useEffect(()=>{
  const host=container.current;
  if(!host)return;
  if(matchMedia('(pointer: coarse)').matches){arrangeLabels();return;}
  const canvas=document.createElement('canvas');
  canvas.className='prism-surface';
  canvas.setAttribute('aria-hidden','true');
  host.prepend(canvas);glassCanvas.current=canvas;
  surface.current=createPrismSurface(canvas,()=>latestDraw.current());
  const removeSky=mountNightSky(host);
  arrangeLabels();
  return ()=>{removeSky();surface.current?.dispose();surface.current=null;glassCanvas.current=null;canvas.remove();};
 },[]);
 function fitAll(){
  if(!instance)return;
  stopSnap();autoFit.current=true;
  // The former .25 minimum cropped the graph before fitView could fit it.
  void instance.fitView({padding:.16,minZoom:.02,maxZoom:1,duration:0}).then(arrangeLabels);
 }
 useEffect(()=>{
  if(!active){if(turning.current)finishTurn();return;}
  arrangeLabels();return()=>cancelAnimationFrame(labelFrame.current);
 },[active,projected,props.edges,instance]);
 useEffect(()=>{
  let alive=true;
  const refresh=()=>{if(alive)latestDraw.current();};
  document.fonts.ready.then(refresh);
  document.fonts.addEventListener('loadingdone',refresh);
  return()=>{alive=false;document.fonts.removeEventListener('loadingdone',refresh);};
 },[instance]);
 useEffect(()=>{
  if(!instance||fitted.current||!nodes.length||nodes.some(n=>!n.measured?.width))return;
  fitted.current=true;if(!pendingReveal.current)fitAll();
 },[nodes,instance]);

 function selectOnly(id:string){
  setNodes(ns=>{
   let changed=false;
   const next=ns.map(node=>{
    const selected=node.id===id;
    if(Boolean(node.selected)===selected)return node;
    changed=true;
    return {...node,selected};
   });
   return changed?next:ns;
  });
 }
 function changeNodes(changes:NodeChange[]){
  const selection=changes.find(c=>c.type==='select'&&c.selected);
  if(selection?.type==='select')selectOnly(selection.id);
  const allowed=changes.filter(c=>c.type!=='position'||(c.id!==canceledDrag.current&&(!dragging.current||c.id===dragging.current)));
  if(!allowed.length)return;
  if(!orbitEnabled||angleRef.current===0){onNodesChange(allowed);return;}
  onNodesChange(allowed.map(c=>c.type==='position'&&c.position?{...c,position:layoutPoint(c.id,nodes.find(n=>n.id===c.id)?.type,c.position)}:c));
 }
 useEffect(()=>{
  if(!instance||!container.current)return;
  let previous={width:container.current.clientWidth,height:container.current.clientHeight};
  let resizeFrame=0;
  const resize=()=>{
    const host=container.current;if(!host)return;
    const width=host.clientWidth,height=host.clientHeight;
    if(width===previous.width&&height===previous.height)return;
    if(pendingReveal.current){arrangeLabels();}
    else if(autoFit.current)fitAll();
    else{const v=instance.getViewport();void instance.setViewport({...v,x:v.x+(width-previous.width)/2,y:v.y+(height-previous.height)/2},{duration:0}).then(arrangeLabels);}
    previous={width,height};
  }
  const observer=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);});
  observer.observe(container.current);
  return()=>{observer.disconnect();cancelAnimationFrame(resizeFrame);};
 },[instance]);
 useEffect(()=>{
  setNodes(previous=>{
   const previousById=new Map(previous.map(node=>[node.id,node]));
   return incoming.map(node=>{
    const existing=previousById.get(node.id);
    return existing?{...existing,...node,position:dragging.current===node.id?existing.position:node.position,measured:existing.measured}:node;
   });
  });
 },[incoming,setNodes]);
 // Search and view changes refit. Expanding a relation keeps the same camera.
 useEffect(()=>{if(instance&&fitted.current&&!pendingReveal.current)fitAll();},[fitScope,instance]);
 useEffect(()=>{
  if(!instance||!reveal||lastReveal.current===reveal.epoch||!nodes.some(n=>n.id===reveal.id&&n.measured?.width))return;
  stopSnap();autoFit.current=false;
  let frame=0;
  // Let the reading/explorer layout and ResizeObserver settle before locating the target.
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{
   const host=container.current,node=instance.getInternalNode(reveal.id);if(!host||!node)return;
   lastReveal.current=reveal.epoch;
   const current=instance.getViewport();
   const shape=host.querySelector(`[data-id="${CSS.escape(reveal.id)}"] .prism-shape, [data-id="${CSS.escape(reveal.id)}"] .mirror-shape`);if(!shape)return;
   const r=shape.getBoundingClientRect(),h=host.getBoundingClientRect();
   const object={x:(r.x-h.x-current.x)/current.zoom,y:(r.y-h.y-current.y)/current.zoom,width:r.width/current.zoom,height:r.height/current.zoom};
   const safe={x:64,y:16,width:Math.max(1,host.clientWidth-80),height:Math.max(1,host.clientHeight-84)};
   const origin=reveal.restore?restoreCamera(reveal.restore,host.clientWidth,host.clientHeight):current;
   const next=locateCamera(origin,object,safe,!!reveal.restore);
   const changed=Math.abs(current.x-next.x)>.5||Math.abs(current.y-next.y)>.5||Math.abs(current.zoom-next.zoom)>.001;
   void (changed?instance.setViewport(next,{duration:reduced()?0:180}):Promise.resolve(true)).then(()=>{
    if(!container.current||lastReveal.current!==reveal.epoch)return;arrangeLabels();publishView();onRevealHandled?.(reveal.epoch);
   });
  });});
  return()=>cancelAnimationFrame(frame);
 },[instance,reveal,nodes]);
 return <div className="graph-host" inert={!active} data-orbit-degrees={Math.round(angle*360/fullTurn)} data-dense={incoming.filter(n=>n.type==='spectral').length>14} data-sky-paused={skyPaused} ref={container} onPointerDownCapture={event=>{if((event.target as Element).closest('.react-flow__renderer'))stopSnap();}} onMouseOver={event=>{const id=(event.target as Element).closest<HTMLElement>('.react-flow__node')?.dataset.id||null;followHover(id);}} onMouseLeave={()=>followHover(null)} onBlur={()=>followHover(null)} onFocus={event=>{followHover((event.target as Element).closest<HTMLElement>('.react-flow__node')?.dataset.id||null);}}>
  <div className="sky-depth" aria-hidden="true"/>
  <div className="cursor-bloom" aria-hidden="true"><span className="cursor-dust" ref={cloudSize}/></div>
  <ReactFlow {...props} fitView={false} onMoveStart={(event,view)=>{
   if(cameraSettle.current)clearTimeout(cameraSettle.current);
   inCameraMotion.current=true;
   if(event){stopSnap();startZoom.current=view.zoom;autoFit.current=false;}
   props.onMoveStart?.(event,view);
  }} onMove={(event,view)=>{
   inCameraMotion.current=true;
   if(event instanceof WheelEvent)pinchPoint.current={x:event.clientX,y:event.clientY};
   else if(event && 'touches' in event){
    if(event.touches.length===2){
     const [a,b]=Array.from(event.touches);
     pinchPoint.current={x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2};
    }else if(event.touches.length===1 && pinchPoint.current){
     pinchPoint.current={x:event.touches[0].clientX,y:event.touches[0].clientY};
    }
   }
   followCamera(view);props.onMove?.(event,view);
  }} onMoveEnd={(event,view)=>{
   if(!pinching.current && snapTarget.current===null){settleCamera();publishView();}
   props.onMoveEnd?.(event,view);
  }} multiSelectionKeyCode={null} selectionKeyCode={null} selectionOnDrag={false} onNodeDragStart={(event,node,items)=>{canceledDrag.current=null;originalPosition.current=nodes.find(n=>n.id===node.id)?.position??null;dragging.current=node.id;container.current?.classList.add('dragging-object');autoFit.current=false;selectOnly(node.id);props.onNodeDragStart?.(event,node,items);}} onNodeDragStop={(event,node,items)=>{if(node.id===canceledDrag.current)return;const original=(n:Node)=>({...n,position:layoutPoint(n.id,n.type,n.position)});props.onNodeDragStop?.(event,original(node),items.map(original));dragging.current=null;arrangeLabels();}} onInit={flow=>{setInstance(flow);props.onInit?.(flow);}} nodes={projected} onNodesChange={changeNodes}>
   {props.children}<PlanetaryOrbits nodes={nodes}/><Controls showZoom={false} showInteractive={false} onFitView={fitAll}>
    <ControlButton aria-label="Zoom In" title="放大" onClick={()=>stepZoom(1)}><Plus/></ControlButton>
    <ControlButton aria-label="Zoom Out" title="缩小" onClick={()=>stepZoom(-1)}><Minus/></ControlButton>
    <ControlButton className="sky-control" disabled={motion.locked} aria-label={skyPaused?'继续星云与环绕星光':'暂停星云与环绕星光'} aria-pressed={skyPaused} title="暂停或继续星云与环绕星光" onClick={motion.toggle}>{skyPaused?<Play/>:<Pause/>}</ControlButton>
   </Controls>
  </ReactFlow>
  {orbitEnabled&&<div className="orbit-control" title="触控板双指横滑或拧转；触屏双指旋转">
   <Orbit size={16} aria-hidden="true"/><span>星环</span><input type="range" aria-label="星环旋转角度" min={0} max={360} step={1} value={Math.round(angle*360/fullTurn)} onPointerUp={finishTurn} onKeyUp={finishTurn} onBlur={finishTurn} onChange={event=>{
    const next=Number(event.target.value)*fullTurn/360;
    beginTurn();angleRef.current=next;setAngle(next);
    clearTimeout(sliderTimer.current);sliderTimer.current=setTimeout(finishTurn,150);
   }}/><output>{Math.round(angle*360/fullTurn)}°</output>
   <button type="button" disabled={angle===0} onClick={()=>{beginTurn();angleRef.current=0;setAngle(0);finishTurn();}} aria-label="重置星环角度" title="重置星环角度"><RotateCcw size={15}/></button>
  </div>}
  <svg ref={leaders} className="label-leaders" aria-hidden="true"/>
  {hiddenLabels>0&&<div className="overview-note">收起 {hiddenLabels} 个标签<span> · 放大或切换列表查看</span></div>}
 </div>;
}
