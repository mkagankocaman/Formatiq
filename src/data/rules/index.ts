import { InstituteRules } from '../../types/thesis';
import { parseResilientJson } from './jsonRepair';

// Raw string import of each institute's rule specification
// Vite treats '?raw' as text, so any file formatting quirks won't crash the Vite build
import gaziEbeRaw from './gazi_ebe.json?raw';
import selcukSbeRaw from './selcuk_sbe.json?raw';
import istanbulSbeRaw from './istanbul_sbe.json?raw';
import marmaraSbeRaw from './marmara_sbe.json?raw';
import ankaraSbeRaw from './ankara_sbe.json?raw';

// Type-safe parsed rules
export const GAZI_EBE_RULES = parseResilientJson<InstituteRules>(gaziEbeRaw);
export const SELCUK_SBE_RULES = parseResilientJson<InstituteRules>(selcukSbeRaw);
export const ISTANBUL_SBE_RULES = parseResilientJson<InstituteRules>(istanbulSbeRaw);
export const MARMARA_SBE_RULES = parseResilientJson<InstituteRules>(marmaraSbeRaw);
export const ANKARA_SBE_RULES = parseResilientJson<InstituteRules>(ankaraSbeRaw);

// Registry of all active institute guidelines
export const ALL_INSTITUTES: Record<string, InstituteRules> = {
  gazi_ebe: GAZI_EBE_RULES,
  selcuk_sbe: SELCUK_SBE_RULES,
  istanbul_sbe: ISTANBUL_SBE_RULES,
  marmara_sbe: MARMARA_SBE_RULES,
  ankara_sbe: ANKARA_SBE_RULES
};

export const ALL_INSTITUTES_LIST: InstituteRules[] = Object.values(ALL_INSTITUTES);

export function getInstituteRules(id: string): InstituteRules | undefined {
  return ALL_INSTITUTES[id];
}

