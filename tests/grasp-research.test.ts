import test from 'node:test';
import assert from 'node:assert/strict';
import {tsImport} from 'tsx/esm/api';
import {foldedView} from '../src/lib/folding.ts';
import type {Graph} from '../src/lib/model.ts';
const {courseSeed:g}:{courseSeed:Graph}=await tsImport('../src/content/registry.ts',import.meta.url);
test('grasp research is sourced, visible in two hops and connected across lenses',()=>{
 for(const lens of ['domain','ecology','cognition']){
  const nodes=g.nodes.filter(n=>n.lens===lens);
  const view=foldedView(nodes,g.relations,nodes[0].id);
  const prefix='node-'+(lens==='ecology'?'ecosystem':lens)+'-grasp-';
  const additions=view.nodes.filter(n=>n.id.startsWith(prefix));
  assert.deepEqual(additions.map(n=>n.id).sort(),
   ['collision','depth','eval','pose','seal','track'].map(key=>prefix+key));
  for(const n of additions){
   assert.ok(n.sources[0].startsWith('https://'));
   const adjacent=g.relations.flatMap(e=>e.source===n.id?[e.target]:e.target===n.id?[e.source]:[]);
   assert.equal(new Set(g.nodes.filter(v=>adjacent.includes(v.id)).map(v=>v.lens)).size,3);
  }
 }
});
