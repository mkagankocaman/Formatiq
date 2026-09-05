/**
 * OpenXML Twip / Metric Units Conversion Constants
 * 
 * 1 inch = 1440 twips = 25.4 mm = 2.54 cm
 * 1 twip = 0.0176388889 mm
 * 1 twip = 0.00176388889 cm
 * 1 half-point (w:sz) = 0.5 pt
 * 1 line spacing (w:line) = 240 twips per single line (1.0 = 240, 1.5 = 360, 2.0 = 480)
 */

export const TWIP_TO_MM = 0.0176388889;
export const TWIP_TO_CM = 0.00176388889;
export const MM_TO_TWIP = 1 / 0.0176388889;
export const CM_TO_TWIP = 1 / 0.00176388889;
export const PT_TO_TWIP = 20;

export function twipsToMm(twips: number): number {
  return Math.round(twips * TWIP_TO_MM * 10) / 10;
}

export function twipsToCm(twips: number): number {
  return Math.round(twips * TWIP_TO_CM * 100) / 100;
}

export function mmToTwips(mm: number): number {
  return Math.round(mm * MM_TO_TWIP);
}

export function cmToTwips(cm: number): number {
  return Math.round(cm * CM_TO_TWIP);
}

export function ptToHalfPt(pt: number): number {
  return Math.round(pt * 2);
}

export function halfPtToPt(halfPt: number): number {
  return halfPt / 2;
}

export function lineMultiplierToTwips(multiplier: number): number {
  return Math.round(multiplier * 240);
}

export function twipsToLineMultiplier(twips: number): number {
  const mult = Math.round((twips / 240) * 100) / 100;
  return mult === 0 ? 1.0 : mult;
}
