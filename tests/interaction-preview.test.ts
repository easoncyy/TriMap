// Preview the actual integrated application with a disposable database.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
