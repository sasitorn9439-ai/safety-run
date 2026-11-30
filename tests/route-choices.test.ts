import { expect, it } from 'vitest';
import { createRun, replayRun, type InputEntry } from '../shared/sim.js';
import golden from './golden.json';

it('changes the course when a route is chosen and verifies the recorded choice', () => {
  for (const { seed, inputs: original } of golden) {
    const run = createRun(seed);
    const inputs: InputEntry[] = [];
    let cursor = 0;
    expect(run.input('route-maintenance')).toBe(false);
    while (run.view().route !== 'choice' && run.tick < 14000) {
      while (original[cursor]?.[0] === run.tick) {
        const action = original[cursor++][1];
        if (typeof action === 'number' && run.answer(action)) inputs.push([run.tick, action]);
        else if ((action === 'left' || action === 'right' || action === 'up' || action === 'down') && run.input(action)) {
          inputs.push([run.tick, action]);
        }
      }
      if (run.finished) break;
      run.step();
    }
    if (run.view().route !== 'choice' || run.finished) continue;
    expect(run.input('route-maintenance')).toBe(true);
    expect(run.input('route-standard')).toBe(false);
    expect(run.view().route).toBe('maintenance');
    inputs.push([run.tick, 'route-maintenance']);
    while (!run.finished && run.tick < 14000) run.step();
    if (!run.finished) continue;
    expect(replayRun(seed, run.tick, inputs, 3)?.score).toBe(run.score());
    expect(replayRun(seed, run.tick, inputs, 2)).toBeNull();
    return;
  }
  throw new Error('The fixture did not finish a maintenance route');
});

it('falls back to the standard route when the player does not choose', () => {
  const current = createRun(2, undefined, undefined, { startDist: 1499 });
  const previous = createRun(2, undefined, undefined, { startDist: 1499, rules: 2 });
  while (current.view().dist < 1500) { current.step(); previous.step(); }
  expect(current.view().route).toBe('choice');
  expect(previous.view().route).toBeNull();
  expect(current.view().objs).toEqual(previous.view().objs);
});
