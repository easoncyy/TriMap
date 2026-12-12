import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { resolve } from 'node:path';

test('Pages worker SQL keeps the sample and G65 independent across initialization and publication', async (t) => {
  const here = import.meta.dirname;
  const bundle = await build({
    entryPoints: [resolve(here, 'worker.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    alias: {
      'next/server': resolve(here, 'server.ts'),
      '@/lib/storage': resolve(here, 'storage.ts'),
      '@/lib/auth': resolve(here, 'auth.ts'),
      '@': resolve(here, '../src'),
    },
    define: { BUILD_REVISION: '"test"' },
  });
  const { default: worker } = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  );
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(resolve(here, 'migrations/0001_initial.sql'), 'utf8'));
  // Mirror the D1 methods used by storage.ts. This does not use remote D1.
  const DB = {
    prepare(sql: string) {
      const statement = sqlite.prepare(sql);
      let args: (string | number)[] = [];
      return {
        bind(...values: typeof args) {
          args = values;
          return this;
        },
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => ({ meta: statement.run(...args) }),
      };
    },
    batch: (commands: { run: () => unknown }[]) => commands.map((c) => c.run()),
  };
  const env = { DB, VISITOR_SECRET: crypto.randomUUID(), MAINTAINER_PASSWORD: crypto.randomUUID() };
  const origin = 'https://example.org';
  const send = (path: string, data?: unknown, cookie = '', version = '') =>
    worker.fetch(
      new Request(origin + path, {
        method: data ? 'POST' : 'GET',
        body: JSON.stringify(data),
        headers: { host: 'example.org', origin, cookie, 'x-atlas-content-version': version },
      }),
      env,
    );
  const list = await (await send('/api/atlases')).json();
  assert.deepEqual(
    list.atlases.map((a: { id: string }) => a.id),
    ['g65', 'official'],
  );
  const url = '/api/atlas?id=g65';
  const first = await (await send(url)).json();
  assert.equal(first.meta.canEdit, false);
  assert.equal(first.meta.ownerName, '浙江大学人工智能课程 G65');
  const sample = await (await send('/api/atlas')).json();
  assert.equal(sample.meta.id, 'official');
  assert.equal(sample.meta.course, undefined);
  const login = await send('/api/session', { password: env.MAINTAINER_PASSWORD });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const draft = { action: 'draft', nodes: first.nodes, relations: first.relations };
  draft.nodes[0].title = 'local change';
  assert.equal((await send(url, draft)).status, 401);
  assert.equal((await send(url, draft, cookie, first.contentVersion)).status, 200);
  assert.equal((await send(url, draft, cookie, first.contentVersion)).status, 400);
  const pending = await (await send(url, undefined, cookie)).json();
  assert.deepEqual(pending.draft.research, first.research);
  assert.equal(
    (await send(url, { action: 'publish', reason: 'fixture' }, cookie, pending.contentVersion)).status,
    200,
  );
  assert.equal((await (await send(url)).json()).nodes[0].title, 'local change');
  assert.deepEqual(await (await send('/api/atlas')).json(), sample);
});
