// The AI work list's cost cell (QA-106, P-110, P-123 cost line): the same words as the run card and the run page, so a
// run's cost never reads as a bare "US$0.27 / US$5.58". The list keeps no "about" figure, so only the ceiling and what
// was spent are said (never an invented estimate).
import { costWords } from "./start-setup.ts";

const usd = (n: number) => `US$${n.toFixed(2)}`;
/** "at most US$5.58 · US$0.27 spent" (or "so far" while it runs); a run that could spend nothing says so. */
export function batchCostWords(b: { spent_usd: number; worstCaseUsd: number; mode?: string }, active: boolean): string {
  if (b.worstCaseUsd === 0 && b.spent_usd === 0) return /^(rules|RULES|LOCAL)$/.test(b.mode ?? "") ? "US$0 · rules only, no AI" : "US$0 · no new AI call";
  return `${costWords(null, b.worstCaseUsd)} · ${usd(b.spent_usd)} ${active ? "so far" : "spent"}`;
}
