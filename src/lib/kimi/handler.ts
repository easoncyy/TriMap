import { z } from 'zod';
import { course } from '../course.ts';
import type { Graph } from '../model.ts';
import { callLimit, quota, type Quota } from './quota.ts';
import { passages } from './context.ts';
import { decodeAnswer, kimiRequest } from './answer.ts';

type Usage = { value: string } | undefined | null;
type Services = {
  configured: boolean;
  key: () => Promise<string>;
  limit?: string;
  read: () => Usage | Promise<Usage>;
  reserve: (limit: number) => Usage | Promise<Usage>;
  atlas: (id: string) => Promise<{ public: number; owner: string; state: string } | undefined>;
};
const input = z.strictObject({
  kind: z.enum(['node', 'relation']),
  id: z.string().min(1).max(256),
  question: z.string().trim().min(1).max(300),
});
function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}
const unavailable = () => reply({ error: 'Kimi 暂不可用，请稍后再试。' }, 503);

export async function handleKimi(req: Request, services: Services) {
  try {
    const limit = callLimit(services.limit);
    const current = async () => quota(limit, await services.read());
    if (req.method === 'GET') return reply({ configured: services.configured, quota: await current() });
    if (req.method !== 'POST') return reply({ error: '不支持该请求。' }, 405);
    const origin = new URL(req.url);
    if (req.headers.get('origin') !== origin.protocol + '//' + req.headers.get('host')) {
      return reply({ error: '请求来源不匹配。' }, 403);
    }
    if (
      req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json' ||
      Number(req.headers.get('content-length')) > 4096
    )
      return reply({ error: '请求格式不正确。' }, 400);
    const parsed = input.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return reply({ error: '请选择知识或关系，并输入 1 至 300 字的问题。' }, 400);
    const { question, ...target } = parsed.data;
    const exhausted = (q: Quota) =>
      reply({ error: '全站 AI 额度已用完，仍可查阅图谱与实验。', quota: q }, 429);
    const before = await current();
    if (!before.remaining) return exhausted(before);
    const row = await services.atlas(course.id);
    if (!row?.public || row.owner !== 'system') return reply({ error: '课程图谱暂不可用。' }, 404);
    const graph: Graph = JSON.parse(row.state);
    const context = passages(graph, target, question);
    if (!context.length) return reply({ error: '该内容尚未发布或已更新，请重新打开图谱。' }, 404);
    const key = services.configured && (await services.key()).trim();
    if (!key) return unavailable();
    const body = kimiRequest(question, context);
    if (req.signal.aborted) return reply({ error: '请求已取消。' }, 400);
    const taken = await services.reserve(limit);
    if (!taken) {
      const latest = await current();
      return latest.remaining ? unavailable() : exhausted(latest);
    }
    const usage = quota(limit, taken);
    // Exactly one attempt per reservation. Never echo provider errors, prompts or reasoning.
    const timeout = AbortSignal.timeout(45000);
    try {
      const response = await fetch('https://api.moonshot.cn/v1/chat/completions', {
        method: 'POST',
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.any([req.signal, timeout]),
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body,
      });
      if (!response.ok) return reply({ error: 'Kimi 暂时无法回答，请稍后再试。', quota: usage }, 502);
      const answer = decodeAnswer(await response.json(), context);
      return reply({ answer, quota: usage });
    } catch {
      return reply(
        { error: timeout.aborted ? 'Kimi 响应超时。' : '未取得可核对的回答，请稍后再试。', quota: usage },
        502,
      );
    }
  } catch {
    return unavailable();
  }
}
