// Isolated Next entry. No project routes, production databases or network services required.
import { mkdirSync, cpSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = fileURLToPath(new URL('../../..', import.meta.url));
const dir = resolve(root, 'src/content/experiments/local/standalone');
mkdirSync(resolve(dir, 'app'), { recursive: true });
cpSync(resolve(root, 'public/experiments'), resolve(dir, 'public/experiments'), { recursive: true });
writeFileSync(
  resolve(dir, 'app/layout.jsx'),
  `import '../../../../../app/globals.css';
export const metadata={icons:{icon:'data:,'},title:'光谱实验室 · TriMap',description:'调节模拟参数，观察运动目标的位置误差。'};
export default function Layout({children}){return <html lang="zh-CN"><body><main>{children}</main></body></html>}`,
);
writeFileSync(
  resolve(dir, 'app/page.jsx'),
  `import {LaboratoryPreview as Laboratory} from '../../../../../components/laboratory';
export default function Page(){return <Laboratory/>}`,
);
writeFileSync(
  resolve(dir, 'next.config.mjs'),
  'export default {devIndicators:false,experimental:{externalDir:true}}',
);
const server = spawn(
  process.execPath,
  [
    resolve(root, 'node_modules/next/dist/bin/next'),
    'dev',
    dir,
    '--webpack',
    '--hostname',
    '127.0.0.1',
    '--port',
    process.env.PORT || '3214',
  ],
  { stdio: 'inherit' },
);
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.kill(signal));
server.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
