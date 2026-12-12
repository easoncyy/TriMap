// Isolated, opt-in integration fixture. The shared Atlas and Next routes are owned by
// Supervisor. Only the disposable copy receives the bindings below.
import { cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export function previewAtlas(input: string) {
  function swap(from: string, to: string) {
    assert.ok(from.length && input.includes(from), 'Review Atlas binding: ' + from.slice(0, 60));
    input = input.replace(from, () => to);
  }
  swap(
    'import ReadingPanel',
    `import {useCourseInteractions} from './journey';
import KnowledgeCard from './knowledge';
import ReadingPanel`,
  );
  swap(
    ' const incoming=useRef',
    ` const returning=useRef<null|(()=>void)>(null);
 const incoming=useRef`,
  );
  swap(
    'if(!ready||loadedFor.current!==atlasId)return;',
    'if(!ready||loadedFor.current!==atlasId||returning.current)return;',
  );
  swap(
    'function saveExploration(){',
    'function saveExploration(){if(returning.current){setNotice("请先退出学习路线");return;}',
  );
  swap(
    'function restoreExploration(){',
    'function restoreExploration(){if(returning.current){setNotice("请先退出学习路线");return;}',
  );
  swap(
    'setLocated(null);flushExploration();currentAtlas.current=id;',
    'courseUI.resetStudy();returning.current=null;setLocated(null);flushExploration();currentAtlas.current=id;',
  );
  swap(
    ' function currentLink(){',
    `
 const courseUI=useCourseInteractions({
   atlasId,graph,lens,selected,relation:selectedEdge,versions:store?.revisions,notify:setNotice,
   blocked:!!modal||library||reviewOpen||!!indexRecord||showGuide||linkPending,
   onLocate:navigate,
   onRelation(id){
     const edge=allEdges.find(e=>e.id===id);if(!edge)return;
     navigate(edge.source,id);
     setPrismMode(allNodes.find(n=>n.id===edge.source)?.lens!==allNodes.find(n=>n.id===edge.target)?.lens?'refraction':'dispersion');
     setEdgeId(id);setMirrorId('mirror:'+id);
   },
   onEnter(){
     const snapshot=latest.current,view=camera.current,history=trailViews.current.slice();
     flushExploration();
     returning.current=()=>{
       applyExploration(snapshot);setTrail(trail);trailViews.current=history;setAllRelations(allRelations);
       setQuery(query);setKind(kind);setList(list);setLinking(linking);setExpanded(expanded);
       setMirrorId(mirrorId);setEdgeId(edgeId);setPickingMirror(pickingMirror);setRedirectTarget(redirectTarget);
       setLocated(located);setNavigationEdge(navigationEdge);setPanel(panel);
       setExplorerOpen(explorerOpen);setDetailOpen(detailOpen);setImmersive(immersive);
       setReveal(view?{id:mirrorId||focus,epoch:++revealEpoch.current,restore:view}:null);
     };
     setExplorerOpen(false);setLinking(false);setImmersive(false);
     setMirrors(ms=>ms.map(m=>({...m,targetId:undefined})));
   },
   onExit(){const restore=returning.current;returning.current=null;restore?.();},
   onStep(journeyId,stepId){
     const step=graph?.research?.journeys.find(j=>j.id===journeyId)?.steps.find(s=>s.id===stepId);
     if(step){navigate(step.nodeId,step.relationId);setPrismMode('dispersion');setDetailOpen(false);}
   },
 });
 const spot=courseUI.spotlight;
 function currentLink(){`,
  );
  swap('const searching=!!query.trim()', 'const searching=!!spot||!!query.trim()');
  swap('const explorerDialog=explorerOpen', 'const explorerDialog=!courseUI.dialog&&explorerOpen');
  swap(
    "if(event.key!=='Escape'||event.defaultPrevented",
    'if(event.key!==\'Escape\'||document.querySelector("dialog[open]")||event.defaultPrevented',
  );
  swap(
    'const routeEdges=useMemo(()=>candidateEdges.filter(e=>allRelations',
    'const routeEdges=useMemo(()=>candidateEdges.filter(e=>spot?.edges.has(e.id)||allRelations',
  );
  swap(
    '[candidateEdges,allRelations,pathTree,edgeId,navigationEdge]',
    '[candidateEdges,allRelations,pathTree,edgeId,navigationEdge,spot]',
  );
  swap('optical.edges.filter(e=>allRelations', 'optical.edges.filter(e=>spot?.edges.has(e.id)||allRelations');
  swap(
    '[linking,allEdges,optical.edges,allRelations,pathTree,edgeId,navigationEdge,visibleIds]',
    '[linking,allEdges,optical.edges,allRelations,pathTree,edgeId,navigationEdge,visibleIds,spot]',
  );
  swap(
    ' function autoLayout(){',
    ` const paintedNodes=useMemo(()=>spot?flowNodes.map(n=>({...n,className:('className' in n?n.className||'':'')+' '+spot.nodeClass(n.id)})):flowNodes,[spot,flowNodes]);
 const paintedEdges=useMemo(()=>spot?graphEdges.map(e=>({...e,className:('className' in e?e.className||'':'')+' '+spot.edgeClass(e.data.relationId)})):graphEdges,[spot,graphEdges]);
 function autoLayout(){`,
  );
  swap('nodes={flowNodes} edges={graphEdges}', 'nodes={paintedNodes} edges={paintedEdges}');
  swap(
    "if(n.type==='mirror'){setMirrorId(n.id);setRedirectTarget",
    'courseUI.remember(n.type==="mirror"?{kind:"relation",id:n.id.split(":").slice(1).join(":")}:{kind:"node",id:n.id});if(n.type===\'mirror\'){setMirrorId(n.id);setRedirectTarget',
  );
  swap('<main className="workspace"', '{courseUI.tools}<main className="workspace"');
  swap('<div className="header-actions">', '<div className="header-actions">{courseUI.controls}');
  swap('overlayOpen={!!modal', 'overlayOpen={!!courseUI.dialog||!!modal');
  const reader =
    '<KnowledgeCard graph={graph!} lens={lens} selected={selected} relation={selectedEdge} onLocate={navigate} {...courseUI.readerProps}/>';
  swap(
    input.slice(
      input.indexOf('<div className="eyebrow">RELATION /'),
      input.indexOf('<button className="text-button" onClick={()=>setEdgeId(null)}>返回节点详情'),
    ),
    reader,
  );
  swap('<p className="detail-summary">{selected.summary}</p>', '');
  swap(
    'target=document.getElementById(id);',
    'target=id==="knowledge-sources"?area?.querySelector("[data-sources]"):document.getElementById(id);',
  );
  swap('<p id="knowledge-body" className="body-text">{selected.body}</p>', reader);
  swap(
    input.slice(
      input.indexOf('<div id="knowledge-sources"'),
      input.indexOf('<div className="node-actions"><button onClick={openFeedback}'),
    ),
    '',
  );
  swap(
    'if(store?.meta.id===atlasId)history.replaceState',
    'if(!returning.current&&store?.meta.id===atlasId)history.replaceState',
  );
  swap(
    '},[store,atlasId,lens,focus,root,prismMode,edgeId,allRelations]);',
    '},[store,atlasId,lens,focus,root,prismMode,edgeId,allRelations,courseUI.session]);',
  );
  return input;
}

if (process.argv.includes('--preview')) {
  const cwd = mkdtempSync(join(tmpdir(), 'trimap-journey-'));
  console.log('Temporary preview', cwd);
  try {
    for (const key of [
      'src',
      'public',
      'package.json',
      'package-lock.json',
      'tsconfig.json',
      'next.config.ts',
      'node_modules',
    ]) {
      cpSync(key, join(cwd, key), { recursive: true, verbatimSymlinks: true });
    }
    const file = join(cwd, 'src/components/Atlas.tsx');
    let atlas = previewAtlas(readFileSync(file, 'utf8'));
    if (process.argv.includes('--with-research')) {
      // Only read committed packs. Never copy another checkout's edits or user data.
      const extract = (branch: string, ...paths: string[]) => {
        const archive = execFileSync('git', ['archive', '--format=tar', branch, ...paths], {
          maxBuffer: 32 * 1024 * 1024,
        });
        execFileSync('tar', ['-xf', '-', '-C', cwd], { input: archive });
      };
      extract('codex/trimap-v2-cognition', 'src/content/cognition', 'src/content/revisions');
      extract(
        'codex/trimap-v2-experiments',
        'src/content/experiments/index.ts',
        'src/content/experiments/simulation.ts',
        'src/content/experiments/report.ts',
        'src/components/laboratory',
        'public/experiments',
      );
      const registry = join(cwd, 'src/content/registry.ts');
      writeFileSync(
        registry,
        readFileSync(registry, 'utf8')
          .replace('import cognition from', 'import {createCognition} from')
          .replace('  cognition,', '  createCognition(experiments),'),
      );
      atlas = atlas
        .replace('import KnowledgeCard', "import {Laboratory} from './laboratory';\nimport KnowledgeCard")
        .replace(
          'atlasId,graph,lens,selected,relation:selectedEdge',
          'Laboratory,atlasId,graph,lens,selected,relation:selectedEdge',
        );
    }
    writeFileSync(file, atlas);
    const child = spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', '3215'],
      {
        cwd,
        stdio: 'inherit',
        env: {
          ...process.env,
          ATLAS_DB_FILE: join(cwd, 'preview.sqlite'),
          ATLAS_DATA_FILE: join(cwd, 'absent.json'),
          ATLAS_BUILD_DIR: '.next',
        },
      },
    );
    for (const sig of ['SIGTERM', 'SIGINT'] as const) process.once(sig, () => child.kill(sig));
    child.once('exit', (code) => {
      rmSync(cwd, { recursive: true, force: true });
      process.exitCode = code ?? 0;
    });
  } catch (error) {
    rmSync(cwd, { recursive: true, force: true });
    throw error;
  }
}
