import type { Rules } from './sim.js';

const DAY = 86_400_000;
const THAILAND_OFFSET = 7 * 60 * 60 * 1000;
export const DAILY_RULES = 2 satisfies Rules;

export function dailyCourse(time: number) {
  const number = Math.floor((time + THAILAND_OFFSET) / DAY);
  const day = new Date(number * DAY).toISOString().slice(0, 10);
  const seed = Math.imul(number, 0x9e3779b1) >>> 0;
  return { day, seed };
}

export function isCourseDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().startsWith(value);
}
