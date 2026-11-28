import { STEP } from '../../shared/sim.js';

export const BLACKOUT_SECONDS = 30;
const WARNING_METRES = 95;

export type EmergencyStatus = { kind: 'warning' } | { kind: 'blackout'; seconds: number } | { kind: 'clear' };

export class EmergencyZone {
  private next: number;
  private endsAt = 0;

  constructor(seed: number, startDistance = 0) {
    this.next = startDistance + 1700 + (seed % 900);
  }

  update(distance: number, tick: number): EmergencyStatus {
    if (this.endsAt && tick >= this.endsAt) {
      this.next = distance + 2700;
      this.endsAt = 0;
    }
    if (distance >= this.next && !this.endsAt) this.endsAt = tick + Math.round(BLACKOUT_SECONDS / STEP);
    if (this.endsAt) return { kind: 'blackout', seconds: Math.ceil((this.endsAt - tick) * STEP) };
    return distance >= this.next - WARNING_METRES ? { kind: 'warning' } : { kind: 'clear' };
  }
}
