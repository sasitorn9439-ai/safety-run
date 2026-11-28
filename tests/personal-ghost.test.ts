import { expect, it } from 'vitest';
import { createRun, RULES, type InputEntry } from '../shared/sim.js';
import { PersonalGhost } from '../src/game/personal-ghost.js';

it('replays the saved inputs at the same tick and disappears after the recorded finish', () => {
  const seed = 77;
  const run = createRun(seed);
  const inputs: InputEntry[] = [[0, 'left'], [15, 'up']];
  for (const [tick, action] of inputs) {
    while (run.tick < tick) run.step();
    if (typeof action !== 'number') run.input(action);
  }
  while (!run.finished) run.step();
  const ghost = new PersonalGhost({ seed, rules: RULES, inputs, ticks: run.tick, score: run.score() });

  for (let i = 0; i < run.tick; i++) ghost.advance();
  expect(ghost.frame(run.tick, 1)).toMatchObject({ dist: run.view().dist, px: run.view().px, py: run.view().py });
  expect(ghost.frame(run.tick + 1, 1)).toBeNull();
});
