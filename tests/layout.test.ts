import {test} from 'node:test';
import assert from 'node:assert/strict';
import {balancedLayout} from '../src/lib/layout.ts';
const nodes=['root','a','b','c','isolated'].map(id=>({id,title:id,lens:'domain' as const,kind:'概念',summary:'',body:'',sources:[],status:'待核实' as const,x:0,y:0}));
const edges=[{id:'1',source:'root',target:'a',label:'',reason:''},{id:'2',source:'root',target:'b',label:'',reason:''},{id:'3',source:'a',target:'c',label:'',reason:''}];
test('layout is stable, layered, complete and non-overlapping',()=>{const l=balancedLayout(nodes,edges,'root');assert.deepEqual(l,balancedLayout(nodes,edges,'root'));assert.equal(Object.keys(l.prisms).length,5);assert.ok(Math.hypot(l.prisms.c.x-l.prisms.root.x,l.prisms.c.y-l.prisms.root.y)>Math.hypot(l.prisms.a.x-l.prisms.root.x,l.prisms.a.y-l.prisms.root.y));for(const a of nodes)for(const b of nodes)if(a.id!==b.id)assert.ok(Math.abs(l.prisms[a.id].x-l.prisms[b.id].x)>=240||Math.abs(l.prisms[a.id].y-l.prisms[b.id].y)>=220);});
test('mirrors create an actual bend and avoid knowledge bodies',()=>{const l=balancedLayout(nodes,edges,'root');for(const e of edges){const a=l.prisms[e.source],b=l.prisms[e.target],m=l.mirrors[e.id];assert.ok(Math.abs((b.x-a.x)*(m.y+38-a.y-80)-(b.y-a.y)*(m.x+38-a.x-100))>100);for(const n of Object.values(l.prisms))assert.ok(!(m.x<n.x+200&&m.x+76>n.x&&m.y<n.y+190&&m.y+100>n.y));}});

test('branches surround the light on both sides',()=>{const fan=['root','a','b','c','d'].map(id=>({...nodes[0],id}));const edges=fan.slice(1).map(n=>({id:n.id,source:'root',target:n.id,label:'',reason:''}));const p=balancedLayout(fan,edges,'root').prisms;assert.ok(Object.values(p).some(n=>n.x<p.root.x-100));assert.ok(Object.values(p).some(n=>n.x>p.root.x+100));});
import {routeFrontiers,primaryTree} from '../src/lib/layout.ts';
test('sibling branches occupy separate sectors and main paths contain no cycles',()=>{const ns=['r','a','b','a1','a2','b1','b2'].map(id=>({...nodes[0],id}));const es=[['r','a'],['r','b'],['a','a1'],['a','a2'],['b','b1'],['b','b2']].map(([source,target],i)=>({id:String(i),source,target,label:'',reason:''}));const l=balancedLayout(ns,es,'r');assert.equal(l.treeEdges.size,6);assert.ok(l.prisms.a.x*l.prisms.b.x<0);const direction=(p:{x:number;y:number},q:{x:number;y:number})=>(p.x*q.x+p.y*q.y)/(Math.hypot(p.x,p.y)*Math.hypot(q.x,q.y));for(const id of ['a1','a2'])assert.ok(direction(l.prisms[id],l.prisms.a)>direction(l.prisms[id],l.prisms.b));assert.notEqual(l.prisms.a1.x,l.prisms.a2.x);const tree=primaryTree(ns,[...es,{id:'cross',source:'a1',target:'b1',label:'',reason:''}],'r');assert.equal(tree.treeEdges.size,ns.length-1);});
test('collapsed mirror shelves keep label boxes separated from nodes and one another',()=>{const p={r:{x:0,y:0},leaf:{x:1100,y:0}};const fs=Array.from({length:6},(_,i)=>({edge:{id:'f'+i,source:'leaf',target:'hidden'+i,label:'',reason:''},source:'leaf',target:'hidden'+i}));const routed=routeFrontiers(p,fs,'r');const boxes=Object.values(routed).map(m=>({x:m.x-190,y:m.y-20,width:460,height:250}));for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y);}});

test('course orbits respect the viewport and retain every saved coordinate', async () => {
 const {extendPositions}=await import('../src/lib/layout.ts');
 const fan=Array.from({length:18},(_,i)=>({...nodes[0],id:String(i)}));
 const rays=fan.slice(1).map(n=>({...edges[0],id:n.id,source:'0',target:n.id}));
 const wide=balancedLayout(fan,rays,'0','wide'),phone=balancedLayout(fan,rays,'0','portrait');
 const span=(points:typeof wide.prisms,key:'x'|'y')=>{
  const values=Object.values(points).map(p=>p[key]);
  return Math.max(...values)-Math.min(...values);
 };
 assert.ok(span(wide.prisms,'x')>span(wide.prisms,'y'));
 assert.ok(span(phone.prisms,'y')>span(phone.prisms,'x'));
 assert.deepEqual(extendPositions(phone.prisms,wide.prisms),wide.prisms);
 assert.equal(Object.keys(phone.mirrors).length,rays.length);
 assert.deepEqual(balancedLayout(fan,rays,'0'),balancedLayout(fan,rays,'0','classic'));
});
