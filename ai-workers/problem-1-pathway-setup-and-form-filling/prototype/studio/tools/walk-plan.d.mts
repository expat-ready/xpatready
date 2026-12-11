// Types for walk-plan.mjs (A274, QA-702; ENF-733), so tests/check_walk_plan.ts is type-checked (no implicit any).
export type Walk = { name: string; file: string; expect: "pass" | "fail"; items?: string; via?: string };
export type WalkPlan = { matrix: Walk[]; reason: string; warn: string; pr?: string; sha?: string };
export const CAP: number;
export const APP: string[];
export function importsOf(file: string, root: string): Set<string>;
export function machinery(jdir: string): (file: string) => boolean;
export function titleItems(title: string): string[];
// QA-J1 (P-919): the nightly plan, its batches and entries, the verdict and walks-nightly.json.
export type NightlyBatch = { batch: string; names: string; rows: string };
export type NightlyEntry = { name: string; items: string; journey: boolean; yet?: boolean; elsewhere?: string };
export type NightlyPlan = { matrix: NightlyBatch[]; entries: NightlyEntry[]; reason: string; warn: string; sha: string };
export type NightlyRow = { row: string; journey: string; verdict: string; run_id: string; sha: string; red_nights: number };
export type NightlyReport = { run_id: string; sha: string; date: string; pass: number; fail: number; no_journey_yet: string[]; proven_elsewhere: string[]; red_twice: string[]; rows: NightlyRow[] };
export const NO_JOURNEY_YET: readonly string[];
// NIGHTLY-RED-1211: the Works rows proven in another workflow (row -> workflow), listed, not walked, not failing.
export const PROVEN_ELSEWHERE: Readonly<Record<string, string>>;
export function worksRows(text: string): string[];
export function nightlyPlan(a: { d: string; all: string[]; caps: string; sha?: string; size?: number; yet?: readonly string[]; elsewhere?: Readonly<Record<string, string>> }): NightlyPlan;
export function walkVerdict(w: unknown): "PASS" | "FAIL" | "FAIL (held)" | "FAIL (no result)";
export function nightlyReport(a: { plan: { entries: NightlyEntry[] } | null; results: string; runId: string; sha: string; previous?: unknown; date?: string }): NightlyReport;
export function previousNight(a: { runs: unknown; runId: string | number; now?: string }): string;
export function walkPlan(a: { event: "nightly"; jdir: string; caps?: string | null; sha?: string; root?: string }): NightlyPlan;
export function walkPlan(a: { event: "pull_request" | "workflow_dispatch" | "push" | string; jdir: string; want?: string; changed?: string[]; body?: string; title?: string; pr?: string; sha?: string; caps?: string | null; root?: string }): WalkPlan;
export function walkComment(a: { plan: WalkPlan | null; results: string; runId: string; runUrl: string; sha: string; attempt?: string }): string | null;
export function selftest(): string[];
