import test from 'node:test';
import assert from 'node:assert/strict';
import {constellation} from '../src/lib/constellation.ts';

test('star positions are independent of edge and node ordering',()=>{
 const nodes=Array.from({length:40},(_,i)=>({id:String(i)}));
 const edges=nodes.slice(1).map(({id},i)=>({source:String(Math.floor(i/6)),target:id}));
 const sky=constellation(nodes,edges,'0');
 assert.deepEqual(sky,constellation(nodes.reverse(),edges.reverse(),'0'));
 for(const [i,a] of Object.values(sky).entries()){
  for(const b of Object.values(sky).slice(0,i))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>180);
 }
});
test('isolated stars and cycles retain finite coordinates',()=>{
 const sky=constellation(['a','b','c'].map(id=>({id})),[{source:'a',target:'b'},{source:'b',target:'a'}],'a',true);
 assert.equal(Object.keys(sky).length,3);
 for(const p of Object.values(sky))assert.ok(Number.isFinite(p.x+p.y));
});
import {aim,arc,camera,lift,project} from '../src/lib/celestial.ts';

test('spherical coordinates round trip and a full rotation returns to the same sky',()=>{
 for(const [x,y] of [[0,0],[.62,-.24],[-.3,.5],[2,1]]){
  const v=lift(x,y),a=aim(v);
  const center=camera(a.x,a.y)(v);
  assert.ok(Math.abs(center.z-1)<1e-10);
  const screen=project(camera(2*Math.PI,0)(v),100,0,0);
  assert.ok(Math.hypot(screen.x-100*x,screen.y-100*y)<1e-8);
 }
});
test('relation samples stay on the sphere and follow the shorter arc',()=>{
 const a=lift(-.5,0),b=lift(.5,0);
 const mid=arc(a,b,.5);
 assert.equal(mid.z,1);
 assert.ok(Math.abs(Math.hypot(...Object.values(arc(a,b,.3)))-1)<1e-10);
});
