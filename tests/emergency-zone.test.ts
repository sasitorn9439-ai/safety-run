import { expect, it } from 'vitest';
import { STEP } from '../shared/sim.js';
import { EmergencyZone } from '../src/game/emergency-zone.js';

it('warns before a blackout and restores the lights after 30 seconds of run ticks', () => {
  const zone = new EmergencyZone(0);
  expect(zone.update(1600, 5)).toEqual({ kind: 'clear' });
  expect(zone.update(1690, 6)).toEqual({ kind: 'warning' });
  expect(zone.update(1700, 7)).toEqual({ kind: 'blackout', seconds: 30 });
  expect(zone.update(1700, 7)).toEqual({ kind: 'blackout', seconds: 30 });
  expect(zone.update(2100, 6 + 30 / STEP)).toEqual({ kind: 'blackout', seconds: 1 });
  expect(zone.update(2101, 7 + 30 / STEP)).toEqual({ kind: 'clear' });
});
