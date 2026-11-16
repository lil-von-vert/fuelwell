// Unit conversion. Everything is stored metric (cm, kg, ml, km) and converted for display.

export type WaterUnit = 'ml' | 'l' | 'oz' | 'cup';
export const ML_PER: Record<WaterUnit, number> = { ml: 1, l: 1000, oz: 29.5735, cup: 236.588 };
export const WATER_UNIT_LABEL: Record<WaterUnit, string> = { ml: 'ml', l: 'L', oz: 'oz', cup: 'cups' };

export function mlTo(ml: number, unit: WaterUnit): number {
  return ml / ML_PER[unit];
}
export function toMl(value: number, unit: WaterUnit): number {
  return Math.round(value * ML_PER[unit]);
}
export function fmtWater(ml: number, unit: WaterUnit, withUnit = true): string {
  const v = mlTo(ml, unit);
  const n = unit === 'ml' ? Math.round(v).toLocaleString() : unit === 'l' ? v.toFixed(2).replace(/\.?0+$/, '') : (Math.round(v * 10) / 10).toString();
  return withUnit ? `${n} ${WATER_UNIT_LABEL[unit]}` : n;
}
export function waterQuickAdds(unit: WaterUnit): { label: string; ml: number }[] {
  switch (unit) {
    case 'oz':
      return [8, 12, 16, 24].map((o) => ({ label: `${o} oz`, ml: toMl(o, 'oz') }));
    case 'cup':
      return [0.5, 1, 1.5, 2].map((c) => ({ label: `${c} cup${c === 1 ? '' : 's'}`, ml: toMl(c, 'cup') }));
    case 'l':
      return [0.25, 0.33, 0.5, 0.75].map((l) => ({ label: `${l} L`, ml: toMl(l, 'l') }));
    default:
      return [150, 250, 330, 500].map((m) => ({ label: `${m} ml`, ml: m }));
  }
}

export const kgToLb = (kg: number) => kg * 2.20462;
export const lbToKg = (lb: number) => lb / 2.20462;
export const cmToIn = (cm: number) => cm / 2.54;
export const inToCm = (inch: number) => inch * 2.54;
export const kmToMi = (km: number) => km * 0.621371;
export const miToKm = (mi: number) => mi / 0.621371;

export function fmtWeight(kg: number | null | undefined, unit: 'kg' | 'lb'): string {
  if (kg == null) return '—';
  return unit === 'lb' ? `${(Math.round(kgToLb(kg) * 10) / 10).toFixed(1)} lb` : `${(Math.round(kg * 10) / 10).toFixed(1)} kg`;
}
export function fmtHeight(cm: number | null | undefined, system: 'metric' | 'imperial'): string {
  if (cm == null) return '—';
  if (system === 'imperial') {
    const total = Math.round(cmToIn(cm));
    return `${Math.floor(total / 12)}′ ${total % 12}″`;
  }
  return `${Math.round(cm)} cm`;
}
export function fmtDistance(km: number | null | undefined, system: 'metric' | 'imperial'): string {
  if (km == null) return '';
  return system === 'imperial' ? `${(Math.round(kmToMi(km) * 100) / 100).toString()} mi` : `${(Math.round(km * 100) / 100).toString()} km`;
}
