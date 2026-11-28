import { createRun, type InputEntry, type Rules } from '../../shared/sim.js';
import { LS } from '../lib/storage.js';
import type { Ghost } from '../render/types.js';

interface Recording { seed: number; rules: Rules; ticks: number; inputs: readonly InputEntry[]; score: number }

const key = (id: string) => `srPersonalGhost:${id}`;

export function savePersonalGhost(id: string, recording: Recording) {
  const previous = LS.get<Recording>(key(id));
  if (!previous || recording.score > previous.score) LS.set(key(id), recording);
}

export function loadPersonalGhost(id: string) {
  const recording = LS.get<Recording>(key(id));
  return recording && new PersonalGhost(recording);
}

export class PersonalGhost {
  private readonly run;
  private cursor = 0;
  private previous: Ghost;
  private current: Ghost;

  constructor(private readonly recording: Recording) {
    this.run = createRun(recording.seed, undefined, undefined, { rules: recording.rules });
    this.current = this.previous = this.pose();
  }

  private pose(): Ghost {
    const { dist, px, py, vy, slide } = this.run.view();
    return { dist, px, py, vy, slide };
  }

  advance() {
    if (this.run.tick >= this.recording.ticks) return;
    for (let entry = this.recording.inputs[this.cursor]; entry?.[0] === this.run.tick; entry = this.recording.inputs[++this.cursor]) {
      const action = entry[1];
      if (typeof action === 'number') this.run.answer(action);
      else this.run.input(action);
    }
    this.previous = this.current;
    this.run.step();
    this.current = this.pose();
  }

  frame(playerTick: number, alpha: number): Ghost | null {
    if (playerTick > this.recording.ticks) return null;
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    const a = this.previous, b = this.current;
    return { dist: lerp(a.dist, b.dist), px: lerp(a.px, b.px), py: lerp(a.py, b.py), vy: b.vy, slide: b.slide };
  }
}
