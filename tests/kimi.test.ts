import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { callLimit, readUsage, takeCall } from '../src/lib/kimi/quota.ts';
import { handleKimi } from '../src/lib/kimi/handler.ts';

const origin = 'https://example.org';
const target = { kind: 'node', id: 'task', question: '怎么排查？' };
const answer = { answer: '先检查位置。', boundary: '没有成功率实测。', test: '固定杯型。', refs: [1] };
const completion = (refs = [1]) =>
  Response.json({
    choices: [
      {
        finish_reason: 'stop',
        message: { content: JSON.stringify({ ...answer, refs }), reasoning_content: 'private' },
      },
    ],
  });
function request(body: object = target, from = origin) {
  return new Request(origin + '/api/kimi', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { host: 'example.org', origin: from, 'content-type': 'application/json' },
  });
}
function fixture(limit?: string) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
  const read = db.prepare(readUsage),
    reserve = db.prepare(takeCall);
  const state = JSON.stringify({
    nodes: [
      { id: 'task', lens: 'domain', title: '桌面抓放', summary: '先找杯子。', body: '记录动作。' },
      { id: 'vision', lens: 'domain', title: '感知', summary: '检查位置。', body: '' },
    ],
    relations: [{ id: 'r1', label: '提供感知', reason: '需要位置。', source: 'vision', target: 'task' }],
    draft: { nodes: [{ id: 'private' }] },
    feedback: ['private'],
    revisions: ['private'],
  });
  const services = {
    configured: true,
    limit,
    key: async () => 'fixture',
    read: () => read.get() as { value: string } | undefined,
    reserve: (n: number) => reserve.get(n, n) as { value: string } | undefined,
    atlas: async (id: string) => (id === 'g65' ? { state, owner: 'system', public: 1 } : undefined),
  };
  return { db, services };
}

test('50 calls total across targets, changed limits, maintenance and invalid settings', (t) => {
  const { db, services: s } = fixture();
  t.after(() => db.close());
  assert.equal(callLimit(), 50);
  for (const input of ['-1', '01', '', '20次', 'Infinity', '9007199254740992'])
    assert.throws(() => callLimit(input));
  assert.equal(s.reserve(0), undefined);
  for (let i = 1; i <= 50; i++) assert.equal(s.reserve(callLimit())?.value, String(i));
  assert.equal(s.reserve(50), undefined);
  assert.equal(s.reserve(22), undefined);
  assert.equal(s.reserve(51)?.value, '51');
  db.exec("INSERT INTO settings VALUES ('content_maintenance','active')");
  assert.equal(s.reserve(60), undefined);
  assert.equal(s.read()?.value, '51');
  db.exec("DELETE FROM settings WHERE key='content_maintenance'; UPDATE settings SET value='corrupt'");
  assert.equal(s.reserve(60), undefined);
});

test('anonymous concurrent requests share the last slot and send only published excerpts', async (t) => {
  const { db, services: s } = fixture('50');
  t.after(() => db.close());
  db.exec("INSERT INTO settings VALUES ('kimi_calls_used','49')");
  const calls = t.mock.method(globalThis, 'fetch', async () => completion());
  const relation = { ...target, kind: 'relation', id: 'r1' };
  const results = await Promise.all(
    Array.from({ length: 16 }, (_, i) => handleKimi(request(i % 2 ? target : relation), s)),
  );
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  assert.equal(results.filter((r) => r.status === 429).length, 15);
  assert.equal(calls.mock.callCount(), 1);
  const args = calls.mock.calls[0].arguments;
  assert.equal(args[0], 'https://api.moonshot.cn/v1/chat/completions');
  assert.doesNotMatch(String(args[1]?.body), /private|fixture/);
  const content = await results.find((r) => r.ok)!.text();
  assert.doesNotMatch(content, /private|fixture/);
  assert.match(content, /提供感知/);
  assert.equal(s.read()?.value, '50');
});

test('quota checks, invalid input, private data and missing configuration cost nothing', async (t) => {
  const { db, services: s } = fixture();
  t.after(() => db.close());
  const calls = t.mock.method(globalThis, 'fetch', async () => completion());
  const status = await handleKimi(new Request(origin + '/api/kimi'), s);
  assert.equal((await status.json()).quota.remaining, 50);
  assert.equal((await handleKimi(request(target, 'https://elsewhere.example'), s)).status, 403);
  for (const body of [
    { ...target, id: 'private' },
    { ...target, question: ' ' },
    { ...target, question: 'a'.repeat(301) },
    { ...target, limit: 999 },
    { ...target, atlas: 'personal' },
  ])
    assert.ok(!(await handleKimi(request(body), s)).ok);
  assert.equal((await handleKimi(request(), { ...s, configured: false })).status, 503);
  assert.equal((await handleKimi(request(), { ...s, limit: '0' })).status, 429);
  assert.equal(
    (await handleKimi(request(), { ...s, atlas: async () => ({ owner: 'system', public: 0, state: '{}' }) }))
      .status,
    404,
  );
  assert.equal(s.read(), undefined);
  assert.equal(calls.mock.callCount(), 0);
});

test('provider failures and invalid citations stay charged, without leaking error bodies or retrying', async (t) => {
  const { db, services: s } = fixture('2');
  t.after(() => db.close());
  const calls = t.mock.method(globalThis, 'fetch', async () => completion([999]));
  calls.mock.mockImplementationOnce(async () => new Response('private', { status: 401 }));
  for (const code of [502, 502, 429]) {
    const response = await handleKimi(request(), s);
    assert.equal(response.status, code);
    assert.doesNotMatch(await response.text(), /private|fixture/);
  }
  assert.equal(calls.mock.callCount(), 2);
  assert.equal(s.read()?.value, '2');
});
