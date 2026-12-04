// AS-1c (review round 1, Important 1 on 82e9e27d1; BR-8): the words of a Not eligible result on the case check: every
// disqualifying rule not met, and every pass-mark grid read in full whose total is below its pass mark (Lead 17, 4 Dec),
// with the grid's own words (its total, pass mark and gap). Pure, so the check reads it without a browser.
type Grid = { grid: string; words: string };
export type FailsInput = { failedGates: string[]; missingInputs: string[]; belowPassMark?: string[]; scores?: Grid[] };

export function failsWords(r: FailsInput, label: (gate: string) => string, factWords: (fact: string) => string): string {
  const grids = (r.belowPassMark ?? []).map((k) => r.scores?.find((g) => g.grid === k)?.words.replace(/\.$/, "") ?? `${k}: below the pass mark`);
  const fails = [...r.failedGates.map(label), ...grids].join("; ");
  return `Fails: ${fails}${r.missingInputs.length ? `; also needs: ${r.missingInputs.map(factWords).join(", ")}` : ""}. The representative reviews this, and IRCC decides.`;
}
/** The "How this result is worked out" line for a release with a pass-mark grid (none without one). */
export const PASS_MARK_HOW = "A points grid with a pass mark counts as a rule: read in full, a total below the pass mark gives “Not eligible”; while a fact is missing its total is “so far” and never gives it.";
