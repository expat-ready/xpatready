// Types for tokens.mjs (PL-10), so tests/check_pl10_tokens.ts is type-checked (no implicit any).
export const PATHS: { json: string; css: string; ts: string };
export function build(doc: unknown): { css: string; ts: string };
export const SCRIPT: string;
