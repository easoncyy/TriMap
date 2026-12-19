/** Stable world coordinates. Hidden siblings reserve their place during exploration. */
export function constellation(nodes: readonly {id:string}[], edges:readonly {source:string;target:string}[], root:string, portrait=false){
 const ids=nodes.map(n=>n.id).sort();
 const index=new Map(ids.map((id,i)=>[id,i]));
 const links=ids.map(()=>[] as number[]);
 for(const e of edges){
  const a=index.get(e.source),b=index.get(e.target);
  if(a===undefined||b===undefined||a===b)continue;
  links[a].push(b);links[b].push(a);
 }
 const children=ids.map(()=>[] as number[]), seen=new Set<number>(), roots:number[]=[];
 const weight=ids.map(()=>1);
 for(const r of [index.get(root)??0,...ids.keys()]){
  if(!ids.length||seen.has(r))continue;
  roots.push(r);seen.add(r);
  const queue=[r];
  for(const a of queue)for(const b of links[a].sort((x,y)=>x-y)){
   if(seen.has(b))continue;
   children[a].push(b);seen.add(b);queue.push(b);
  }
  for(const i of queue.reverse())weight[i]=Math.max(1,children[i].reduce((w,j)=>w+weight[j],0));
 }
 const branches=children.flatMap((list,i)=>list.map(j=>[i,j]));
 type P={x:number;y:number};
 function score(points:P[]){
  let cost=0;
  const side=(a:P,b:P,c:P)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for(const [i,j] of branches){
   const a=points[i],b=points[j],x=b.x-a.x,y=b.y-a.y,len=Math.hypot(x,y)||1;
   cost+=len/1000;
   for(const [k,l] of branches){
    if(k<=i||k===j||l===i||l===j)continue;
    const c=points[k],d=points[l];
    if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)cost+=1000;
   }
   for(const p of points){
    const t=((p.x-a.x)*x+(p.y-a.y)*y)/(len*len);
    if(t>0&&t<1)cost+=Math.max(0,145-Math.abs(side(a,b,p))/len)**2/180;
   }
  }
  return cost;
 }
 function trial(seed:number){
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const lengths=ids.map(()=>230+random()**1.4*480);
 const stars=ids.map(()=>({x:0,y:0,dx:0,dy:0}));
 function plant(i:number,start:number,span:number){
  const widths=children[i].map(j=>weight[j]**.76*(.38+random()));
  const total=widths.reduce((a,b)=>a+b,0);
  for(const [slot,j] of children[i].entries()){
   const arc=span*widths[slot]/total,angle=start+arc*(.25+.5*random());
   const radius=lengths[j];
   stars[j].x=stars[i].x+radius*Math.cos(angle);
   stars[j].y=stars[i].y+radius*Math.sin(angle);
   plant(j,angle-Math.max(arc,2.5)*(.3+.4*random()),Math.max(arc,2.5));start+=arc;
  }
 }
 roots.forEach((r,i)=>{
  stars[r].x=480*Math.sqrt(i)*Math.cos(i*2.4);
  stars[r].y=480*Math.sqrt(i)*Math.sin(i*2.4);
  plant(r,random()*6.28,Math.PI*2);
 });
 // Relax once per topology, never on a frame, hover, or camera move.
 for(let pass=0;pass<100;pass++){
  for(let i=0;i<stars.length;i++){
   const a=stars[i];
   for(let j=0;j<i;j++){
    const b=stars[j],x=a.x-b.x,y=a.y-b.y,d=Math.hypot(x,y)||1;
    const f=(Math.max(0,246-d)*.24+Math.min(13,235000/(d*d)))/d;
    a.dx+=x*f;a.dy+=y*f;b.dx-=x*f;b.dy-=y*f;
   }
   for(const j of children[i]){
    const b=stars[j],x=a.x-b.x,y=a.y-b.y,d=Math.hypot(x,y)||1;
    const f=.12*(d-lengths[j])/d;
    a.dx-=x*f;a.dy-=y*f;b.dx+=x*f;b.dy+=y*f;
   }
  }
  for(const a of stars){
   const step=Math.min(.75,32/(Math.hypot(a.dx,a.dy)||1));
   a.x+=a.dx*step;a.y+=a.dy*step;a.dx=a.dy=0;
  }
 }
 return stars;
 }
 let stars=trial(143);
 if(ids.length<160){
  let best=score(stars);
  for(let i=1;i<=8;i++){
   const other=trial(143+i*7919),cost=score(other);
   if(cost<best){stars=other;best=cost;}
  }
 }
 return Object.fromEntries(ids.map((id,i)=>{
  const {x,y}=stars[i];
  return [id,portrait?{x:y,y:x*1.6}:{x:x*1.75,y}];
 }));
}
