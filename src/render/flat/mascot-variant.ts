export type MascotVariant = '1' | '2' | '3' | '4' | '5';

export const mascotVariant = (value: string | null): MascotVariant | null =>
  value === '1' || value === '2' || value === '3' || value === '4' || value === '5' ? value : null;
