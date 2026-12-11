// Types for run-gj.mjs (GJW-1, R1.80), so tests/check_gj_packs.ts is type-checked (no implicit any).
export type Step = { walk?: string; check?: string; what?: string; own?: string };
export type Pack = { title: string; passing: boolean; passedOn?: string; scorecard?: string; steps: Step[] };
export type Packs = { about?: string; copy: { name: string; portBase: number; ttl: number }; packs: Record<string, Pack> };
export const PACKS_FILE: string;
export const WALKS_CAP: number;
export function loadPacks(file?: string): Packs;
export function stepId(s: Step): string;
export function stepFile(s: Step, tests?: string): string;
export function copyLine(text: string): { name: string; port: string; settings: string[] } | null;
export function packProblems(packs: unknown, tests?: string): string[];
export function copyOf(packs: Packs, gj: string): { name: string; port: number; ttl: number };
export function nightlyIds(packs: Packs): string[];
export function copySettings(pack: Pack): string[];
