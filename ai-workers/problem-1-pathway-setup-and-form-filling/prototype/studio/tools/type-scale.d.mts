// Types for tools/type-scale.mjs (QA-1110), so tests/check_pl10_tokens.ts imports it typed.
export const SCRIPT: string;
export const GENERATED: string[];
export const TAILWIND: Record<string, number>;
export function scaleOf(root?: string): number[];
export function offScale(file: string, text: string, scale: number[]): { line: number; found: string }[];
export function check(root?: string): { file: string; line: number; found: string }[];
