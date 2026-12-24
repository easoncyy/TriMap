'use client';
import {useLayoutEffect,useRef} from 'react';
import {Plus,Minus,Maximize} from 'lucide-react';
import {aim,arc,camera,lift,project,skyHash,type XY} from '@/lib/celestial';
import type {CameraSnapshot,RevealRequest} from '@/lib/exploration-navigation';

type Props={
 panorama?:boolean;overview:boolean;initial:string[];
 positions:Record<string,XY>;
 nodes:{id:string;position:XY;selected:boolean;data:{title:string;lightSource:boolean}}[];
 edges:{id:string;source:string;target:string;ariaLabel:string;data:{active:boolean;near:boolean}}[];
 spot?:{nodes:Set<string>;edges:Set<string>}|null;
 onSelect:(item:{id:string;type?:string})=>void;
 onClear:()=>void;
 reveal?:RevealRequest|null;
 handled:(epoch:number)=>void;
 save:(view:CameraSnapshot)=>void;
};
type Hit=XY&{id:string;edge?:boolean};
type Segment={a:XY;b:XY;id:string};
type Box={x:number;y:number;w:number;h:number;id:string};
const dust=Array.from({length:9400},(_,i)=>{
 const y=(i+.5)/4700-1,r=Math.sqrt(1-y*y),a=i*2.399963229728653+skyHash(i+"dust")*.065;
 return {x:r*Math.cos(a),y,z:r*Math.sin(a),mag:skyHash(String(i))**6};
});
function distance(p:XY,{a,b}:Segment){
 const x=b.x-a.x,y=b.y-a.y,t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)));
 return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y);
}
const inside=(p:XY,b:Box)=>p.x>=b.x&&p.y>=b.y&&p.x<=b.x+b.w&&p.y<=b.y+b.h;
const limit=(v:number)=>Math.max(-Math.PI/2,Math.min(Math.PI/2,v));

export default function SkyDome(props:Props){
 const canvas=useRef<HTMLCanvasElement>(null),readout=useRef<HTMLOutputElement>(null);
 const latest=useRef(props), redraw=useRef(()=>{}),control=useRef((step:number)=>{void step;});
 const target=useRef<(id:string)=>void>(()=>{});
 useLayoutEffect(()=>{
  const el=canvas.current!,ctx=el.getContext('2d')!;
  let w=0,h=0,scale=1,frame=0,hover='',lastEpoch=-1;
  let view={x:0,y:0,zoom:1};
  let points:Hit[]=[],segments:Segment[]=[],labels:Box[]=[];
  const pointers=new Map<number,XY>();
  let full=latest.current.overview,moved=false,start:XY={x:0,y:0};
  const request=()=>{if(!frame)frame=requestAnimationFrame(draw);};
  function zoom(factor:number){
   view.zoom=Math.min(12,Math.max(.55,view.zoom*factor));request();
  }
  control.current=step=>{if(!step){full=true;view={x:0,y:0,zoom:1};}zoom(1.45**step);};
  let directions=new Map<string,ReturnType<typeof lift>>();
  target.current=id=>{
   const v=directions.get(id);
   if(v){view={...aim(v),zoom:Math.max(1.45,view.zoom)};request();}
  };
  function draw(){
   frame=0;
   if(!w||!h)return;
   const {nodes,edges,positions,reveal,spot}=latest.current;
   const all=Object.values(positions);
   const baseline=latest.current.initial.map(id=>positions[id]).filter(Boolean);
   const framePoints=baseline.length>2?baseline:all;

   const xs=framePoints.map(p=>p.x),ys=framePoints.map(p=>p.y);
   const x0=(Math.max(...xs)+Math.min(...xs))/2,y0=(Math.max(...ys)+Math.min(...ys))/2;
   const radius=Math.max(260,...(latest.current.panorama?framePoints:all).map(p=>Math.hypot(p.x-x0,p.y-y0)))*1.55;
   const wide=latest.current.panorama;
   const outer=wide?nodes.filter(n=>!latest.current.initial.includes(n.id)): [];
   directions=new Map(nodes.map(n=>[n.id,lift((n.position.x-x0)/radius,(n.position.y-y0)/radius)]));
   // Spread the remaining catalogue over the sky outside the central constellation.
   outer.forEach((n,i)=>{
    const z=.38-1.36*(i+.5)/outer.length;
    const theta=i*2.399963229728653+.22*skyHash(n.id);
    const r=Math.sqrt(1-z*z);
    directions.set(n.id,{x:r*Math.cos(theta),y:r*Math.sin(theta),z});
   });
   if(reveal&&lastEpoch!==reveal.epoch){
    lastEpoch=reveal.epoch;
    if(reveal.restore)view={...reveal.restore.viewport};
    else target.current(reveal.id);
    latest.current.handled(lastEpoch);
   }
   const extent=Math.max(.01,...(full?all:framePoints).map(p=>Math.max(Math.abs(p.x-x0)/w,Math.abs(p.y-y0)/h)));
   scale=(wide?Math.min(w,h)*(full ? .27 : .51):Math.min(Math.min(w,h)*2.3,.435*radius/extent))*view.zoom;
   const rotate=camera(view.x,view.y),cx=w/2,cy=h/2;
   const screen=(p:ReturnType<typeof lift>)=>project(p,scale,cx,cy);
   const fov=4*Math.atan(w/(2*scale))*180/Math.PI;
   if(readout.current)readout.current.textContent='视场 '+fov.toFixed(1)+'°';
   latest.current.save({viewport:{...view},width:w,height:h});
   ctx.clearRect(0,0,w,h);
   const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.hypot(w,h)*.55);
   bg.addColorStop(0,'#0d182c');bg.addColorStop(1,'#030712');
   ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   for(const star of dust){
    const v=rotate(star);
    if(v.z<-.93)continue;
    const p=screen(v);
    if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
    const size=.68+star.mag*1.15;
    ctx.globalAlpha=.17+star.mag*.63;
    ctx.fillStyle=star.y>.25?'#e4eeff':'#c6d8ff';ctx.fillRect(p.x,p.y,size,size);
   }
   ctx.globalAlpha=1;
   const world=new Map([...directions].map(([id,v])=>[id,rotate(v)]));
   segments=[];points=[];labels=[];
   const peripheral=new Set(outer.map(n=>n.id));
   for(const e of edges){
    const a=world.get(e.source),b=world.get(e.target);
    if(!a||!b)continue;
    const active=e.data.active||hover===e.id,near=e.data.near||hover===e.source||hover===e.target;
    if(!active&&!near&&(peripheral.has(e.source)||peripheral.has(e.target)))continue;
    ctx.strokeStyle=active?'#ffe1a4':near?'#a2d4ff':'#7faee8';
    ctx.globalAlpha=spot&&!spot.edges.has(e.id) ? .14 : active ? 1 : near ? .85 : .54;
    ctx.lineWidth=active?1.65:1;
    ctx.beginPath();
    let prev:XY|undefined;
    for(let i=0;i<=18;i++){
     const v=arc(a,b,i/18);
     if(v.z<-.97){prev=undefined;continue;}
     const p=screen(v);
     if(prev){ctx.lineTo(p.x,p.y);segments.push({a:prev,b:p,id:e.id});}
     else ctx.moveTo(p.x,p.y);
     prev=p;
    }
    ctx.stroke();
   }
   const hubs=new Set(edges.filter(e=>e.data.near).flatMap(e=>[e.source,e.target]));
   const ranked=nodes.map(n=>({...n,rank:(n.id===hover?20:n.selected?12:n.data.lightSource?8:hubs.has(n.id)?1:0)+skyHash(n.id)})).sort((a,b)=>b.rank-a.rank);
   for(const n of ranked){
    const v=world.get(n.id)!;
    if(v.z<-.97)continue;
    const p=screen(v);
    if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
    points.push({...p,id:n.id});
    const r=n.data.lightSource?4:1.55+skyHash(n.id)*1.72;
    const color=n.data.lightSource?'#ffd792':['#adcfff','#ffdfb9','#d1e6ff','#b7c8ff'][Math.floor(skyHash(n.id+'t')*4)];
    ctx.globalAlpha=spot&&!spot.nodes.has(n.id)?.32:1;
    const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*6);
    glow.addColorStop(0,'#ffffff');glow.addColorStop(.14,color);glow.addColorStop(.28,color+'65');glow.addColorStop(.6,color+'16');glow.addColorStop(1,color+'00');
    ctx.fillStyle=glow;ctx.fillRect(p.x-r*6,p.y-r*6,r*12,r*12);
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,r*.64,0,Math.PI*2);ctx.fill();
    if(n.rank>=12){
     ctx.strokeStyle='#ffdf9d';ctx.lineWidth=1;
     for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(p.x,p.y,12,i*Math.PI/2+.28,(i+1)*Math.PI/2-.28);ctx.stroke();}
    }
   }
   ctx.globalAlpha=1;
   const byId=new Map(ranked.map(n=>[n.id,n]));
   for(const p of points){
    const n=byId.get(p.id)!,major=n.rank>=8;
    if(!major&&n.rank<Math.max(0,.46-view.zoom*.3))continue;
    ctx.font=(major?'15':'12')+'px "Microsoft YaHei",sans-serif';
    const text=n.data.title.length>28?n.data.title.slice(0,26)+'…':n.data.title,width=ctx.measureText(text).width+10;
    const choices=[[14,-10],[-width-14,-10],[-width/2,14],[-width/2,-35],[10,9],[-width-10,-29]];
    for(const [dx,dy] of choices){
     const box={id:p.id,x:p.x+dx,y:p.y+dy,w:width,h:21};
     if(box.x<5||box.x+width>w-5||box.y<4||box.y+24>h||box.x<60&&box.y>h-155)continue;
     if(labels.some(b=>b.x<box.x+width&&b.x+b.w>box.x&&Math.abs(b.y-box.y)<22)||points.some(q=>inside(q,box)))continue;
     if(!major&&segments.some(s=>inside(s.a,box)))continue;
     labels.push(box);
     ctx.fillStyle=major?'#ffe1ab':'#bacde4';ctx.strokeStyle='#081125';ctx.lineWidth=3;ctx.lineJoin='round';
     ctx.strokeText(text,box.x+5,box.y+15);ctx.fillText(text,box.x+5,box.y+15);break;
    }
   }
  }
  const local=(e:PointerEvent|WheelEvent)=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  function pick(p:XY){
   let best=15,hit:Hit|undefined;
   for(const q of points){const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<best){hit=q;best=d;}}
   if(hit)return hit;
   const label=labels.find(b=>inside(p,b));
   if(label)return label;
   best=7;
   for(const s of segments){const d=distance(p,s);if(d<best){best=d;hit={...p,id:s.id,edge:true};}}
   return hit;
  }
  el.onpointerdown=e=>{
   el.setPointerCapture(e.pointerId);start=local(e);pointers.set(e.pointerId,start);
   moved=pointers.size>1;el.style.cursor='grabbing';
  };
  el.onpointermove=e=>{
   const p=local(e),old=pointers.get(e.pointerId);
   if(!old){
    const id=pick(p)?.id||'';
    if(hover!==id){hover=id;el.style.cursor=id?'pointer':'grab';request();}
    return;
   }
   const other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
   if(other){
    zoom(Math.hypot(p.x-other.x,p.y-other.y)/Math.max(1,Math.hypot(old.x-other.x,old.y-other.y)));
   }else{
    if(!moved&&Math.hypot(p.x-start.x,p.y-start.y)<4)return;
    view.x-=2*(p.x-old.x)/scale;
    view.y=limit(view.y-2*(p.y-old.y)/scale);
   }
   hover='';moved=true;pointers.set(e.pointerId,p);request();
  };
  el.onpointerup=e=>{
   pointers.delete(e.pointerId);el.style.cursor='grab';
   if(moved)return;
   const hit=pick(local(e));
   if(!hit)latest.current.onClear();
   else latest.current.onSelect('edge' in hit&&hit.edge?{type:'mirror',id:'mirror:'+hit.id}:{id:hit.id});
  };
  el.onpointercancel=e=>{pointers.delete(e.pointerId);moved=true;};
  el.onpointerleave=()=>{hover='';request();};
  const wheel=(e:WheelEvent)=>{
   e.preventDefault();
   const p=local(e),before=view.zoom;
   zoom(Math.exp(-Math.max(-.32,Math.min(.32,e.deltaY*(e.deltaMode?18:1)*.0016))));
   const delta=2*(1-before/view.zoom)/scale;
   view.x+=(p.x-w/2)*delta;view.y=limit(view.y+(p.y-h/2)*delta);
  };
  el.addEventListener('wheel',wheel,{passive:false});
  el.onkeydown=e=>{
   if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','-','Home'].includes(e.key))return;
   e.preventDefault();
   if(e.key==='Home')control.current(0);
   if(e.key==='+'||e.key==='-')control.current(e.key==='+'?1:-1);
   view.x+=(Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'))*100/scale;
   view.y=limit(view.y+(Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))*100/scale);
   request();
  };
  redraw.current=request;
  const resize=new ResizeObserver(()=>{
   w=el.clientWidth;h=el.clientHeight;
   const dpi=Math.min(2,window.devicePixelRatio||1);
   el.width=Math.round(w*dpi);el.height=Math.round(h*dpi);ctx.setTransform(dpi,0,0,dpi,0,0);request();
  });
  resize.observe(el);
  return ()=>{cancelAnimationFrame(frame);frame=0;resize.disconnect();el.removeEventListener('wheel',wheel);
   el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=el.onpointerleave=el.onkeydown=null;};
 },[]);
 useLayoutEffect(()=>{latest.current=props;redraw.current();});
 return <div className="celestial-dome">
  <canvas tabIndex={0} aria-label="球面星图，拖动或方向键环视，加减键缩放，Home 回到全景" ref={canvas}/>
  <div className="sky-buttons">
   <button aria-label="星图全景" onClick={()=>control.current(0)}><Maximize size={16}/></button>
   <button aria-label="放大" onClick={()=>control.current(1)}><Plus size={18}/></button>
   <button aria-label="缩小" onClick={()=>control.current(-1)}><Minus size={18}/></button>
  </div>
  <output ref={readout}/>
  <div className="sky-access">
   {props.nodes.map(n=><button key={n.id} onFocus={()=>target.current(n.id)} onClick={()=>props.onSelect({id:n.id})}>{n.data.title}</button>)}
   {props.edges.map(e=><button key={e.id} onFocus={()=>target.current(e.source)} onClick={()=>props.onSelect({id:'mirror:'+e.id,type:'mirror'})}>{e.ariaLabel}</button>)}
  </div>
 </div>;
}
