import { afterEach, expect, it, vi } from 'vitest';
import { FIRST_SEASON_START, seasonStartingAt } from '../shared/seasons.js';
import { wardrobe } from '../server/handlers.js';
import { createMemoryStore } from '../server/memory-store.js';

afterEach(() => vi.useRealTimers());

it('counts submitted results across runs and drops their progress at the next Monday boundary', async () => {
  vi.useFakeTimers();
  const first = seasonStartingAt(FIRST_SEASON_START);
  vi.setSystemTime(first.start);
  const store = createMemoryStore(), id = '3001';
  await store.avatarOf(id);
  for (const runNo of [1, 2]) {
    const run = await store.createRun({ id, runNo, name: '', tokenHash: '', ua: '', seed: 1 });
    await store.finishRun(String(run), { score: 10, secs: 1, dist: 10, loot: 0, missions: { ppeSets: runNo, nearMisses: 10 } });
  }
  expect((await wardrobe(store, { id, action: 'missions' })).body).toMatchObject({ progress: { ppeSets: 3, nearMisses: 20 } });
  expect((await wardrobe(store, { id })).body).toMatchObject({ boxes: 10 });
  expect((await store.wardrobe(id)).earned).toBe(10);
  vi.setSystemTime(first.end);
  expect((await wardrobe(store, { id, action: 'missions' })).body).toMatchObject({ progress: { ppeSets: 0, nearMisses: 0 } });
});
