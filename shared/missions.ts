export const WEEKLY_MISSIONS = {
  ppeSets: { goal: 3, chests: 5 },
  nearMisses: { goal: 20, chests: 5 },
} as const;

export type MissionKey = keyof typeof WEEKLY_MISSIONS;
export const MISSION_KEYS: readonly MissionKey[] = ['ppeSets', 'nearMisses'];
export type MissionProgress = Record<MissionKey, number>;
