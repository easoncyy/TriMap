// Local-only rendering harness. The host and all content modules remain unchanged.
import { build } from 'esbuild';
import { createServer, request } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const dir = import.meta.dirname,
  root = resolve(dir, '../../..');
const peers = process.argv.includes('--peers');
const port = Number(process.env.VISUAL_PORT || 3216);
const checkout = (role) => {
  const path = resolve(root, '../../trimap-v2-' + role + '/TriMap');
  return peers && existsSync(path + '/src/content') ? path : root;
};
const study = checkout('interaction'),
  lab = checkout('experiments'),
  history = checkout('cognition');
const entry = (path) => existsSync(path + '.tsx') || existsSync(path + '.ts');
const available =
  entry(study + '/src/components/journey/index') && entry(study + '/src/components/knowledge/index');
const laboratory = entry(lab + '/src/components/laboratory/index');

const alias = {
  '@': root + '/src',
  react: root + '/node_modules/react',
  'react-dom': root + '/node_modules/react-dom',
  'lucide-react': root + '/node_modules/lucide-react',
  'preview-journeys': study + '/src/content/journeys/index.ts',
  'preview-study': study + '/src/components/journey',
  'preview-knowledge': study + '/src/components/knowledge',
  'preview-lab': lab + '/src/components/laboratory',
  'preview-history': history + '/src/content/revisions/index.ts',
  'preview-experiments': lab + '/src/content/experiments/index.ts',
};
const files = await build({
  entryPoints: [dir + '/preview.jsx', dir + '/home.jsx'],
  bundle: true,
  write: false,
  outdir: 'preview',
  jsx: 'automatic',
  minify: true,
  external: ['/optical/*', '/visual/*', '/materials/*'],
  alias,
  format: 'esm',
  splitting: true,
  loader: { '.module.css': 'local-css' },
  define: { HAS_STUDY: String(available), HAS_LAB: String(laboratory) },
  plugins: [
    {
      name: 'visual-slots',
      setup(api) {
        api.onResolve({ filter: /^\.\/(OpticalNodes|SpectralEdge)$/ }, (args) => {
          if (args.importer === root + '/src/components/Atlas.tsx') return { path: dir + '/Optics.tsx' };
        });
        api.onResolve({ filter: /^preview-(study|knowledge)$/ }, () =>
          available ? undefined : { path: dir + '/preview.jsx', namespace: 'empty' },
        );
        api.onResolve({ filter: /^preview-lab$/ }, () =>
          laboratory ? undefined : { path: dir + '/preview.jsx', namespace: 'empty' },
        );
        api.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({
          contents: 'export default null; export const KnowledgeCard=null,useCourseInteractions=null;',
        }));
      },
    },
  ],
});
const assets = new Map(files.outputFiles.map((f) => ['/' + f.path.split('/').pop(), f.contents]));
const faces = readFileSync(root + '/public/optical/type/faces.css', 'utf8');
const display = faces.match(/@font-face\s*\{[^}]*Observatory Display[^}]*\}/g)?.join('\n') ?? '';
const html = `<!DOCTYPE html><html lang="zh-CN" data-type="software"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="page-type" content="software"><meta name="site-kind" content="software">
<title>TriMap · 光谱 | 具身视觉智能研究图谱</title>
<meta name="description" content="面向机器人操作的具身视觉智能">
<link rel="stylesheet" href="/optical/type/faces.css">
<link rel="stylesheet" href="/optical/type/role-faces.css">
<link rel="stylesheet" href="/optical/type/ibm-plex-sc/faces.css">
<link rel="stylesheet" href="/preview.css"></head><body><div id="root"></div>
<script type="module" src="/preview.js"></script></body></html>`;
const landing = html
  .replace(/<link rel="stylesheet"[^>]+>/g, '')
  .replace(
    '</head>',
    `
<style>body{margin:0;background:#070c14;color-scheme:dark;font-size:14px}
*{box-sizing:border-box}button{font:inherit;cursor:pointer}a{color:inherit;text-decoration:none}
${display}</style><link rel="stylesheet" href="/home.css"></head>`,
  )
  .replace('/preview.js', '/home.js');
createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  if (assets.has(path)) {
    res.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'text/javascript');
    res.end(assets.get(path));
    return;
  }
  if (['/', '/map/', '/map', '/materials/'].includes(path)) {
    res.setHeader('Content-Type', 'text/html;charset=utf-8');
    res.end(path === '/' ? landing : html);
    return;
  }
  if (
    /^\/experiments\/a\/(comparison.svg|summary.json|raw.csv)$/.test(path) &&
    existsSync(join(lab, 'public', path))
  ) {
    res.setHeader(
      'Content-Type',
      path.endsWith('svg') ? 'image/svg+xml' : path.endsWith('csv') ? 'text/csv' : 'application/json',
    );
    res.end(readFileSync(join(lab, 'public', path)));
    return;
  }
  const proxy = request(
    { hostname: '127.0.0.1', port: 3217, path: req.url, method: req.method, headers: req.headers },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    },
  );
  proxy.on('error', () => {
    res.writeHead(502);
    res.end('Start the isolated Next server on 3217.');
  });
  proxy.end();
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/', { available, laboratory }));
