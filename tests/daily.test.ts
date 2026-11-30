import { afterEach, expect, it, vi } from 'vitest';
import { DAILY_RULES } from '../shared/daily.js';
import { createRun } from '../shared/sim.js';
import { dailyLeaderboard, finish, leaderboard, start } from '../server/handlers.js';
import { createMemoryStore } from '../server/memory-store.js';

afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

it('gives players the same course and keeps a midnight-crossing score in its original daily board', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T16:59:59Z'));
  const store = createMemoryStore();
  const first = await start(store, { id: '1001', mode: 'daily' }, 'test');
  const second = await start(store, { id: '1002', mode: 'daily' }, 'test');
  const attempt = first.body as { seed: number; token: string; run: number };
  expect(second.body).toMatchObject({ seed: attempt.seed, courseDay: '2026-12-02' });

  const run = createRun(attempt.seed, undefined, undefined, { daily: true, rules: DAILY_RULES });
  while (!run.finished) run.step();
  vi.setSystemTime(new Date('2026-12-02T17:05:00Z'));
  const result = await finish(store, { id: '1001', run: attempt.run, token: attempt.token, ticks: run.tick, inputs: [] });
  expect(result).toMatchObject({ status: 200, body: { score: run.score(), courseDay: '2026-12-02' } });
  expect((await leaderboard(store, '1001')).body).toMatchObject({ total: 0 });
  expect((await dailyLeaderboard(store, '1001', null)).body).toMatchObject({ day: '2026-12-03', total: 0 });
  expect((await dailyLeaderboard(store, '1001', '2026-12-02')).body).toMatchObject({ rank: 1, top: [{ score: run.score(), me: true }] });
  expect((await dailyLeaderboard(store, '', '2026-02-30')).status).toBe(400);
  expect((await dailyLeaderboard(store, '', '2026-12-04')).status).toBe(400);
  expect((await start(store, { id: '1001', mode: 'daily' }, 'test')).body).not.toMatchObject({ seed: attempt.seed });
});

it('counts solo and daily attempts separately when capped', async () => {
  vi.stubEnv('MAX_PLAYS', '1');
  const store = createMemoryStore();
  expect((await start(store, { id: '1001', mode: 'daily' }, 'test')).status).toBe(200);
  expect((await start(store, { id: '1001', mode: 'daily' }, 'test')).status).toBe(409);
  expect((await start(store, { id: '1001' }, 'test')).status).toBe(200);
  expect((await start(store, { id: '1001' }, 'test')).status).toBe(409);
});
