// FO-15s BR-9 (AG-3-36): the verdict badge on the board card and the pipeline List row: the word `GET prospects` carries
// for a reader with the assessment view key (worked out once for the whole list on the server, challenge B1), never a
// number or a next action. No word (no key, a company, an older server): nothing is drawn (BR-10).
import { Pill } from "@/components/ui/controls";
import { OUTCOME_TONE, OUTCOME_WORDS } from "./contract";

export type BadgeWord = keyof typeof OUTCOME_WORDS;

export function AssessmentBadge({ word }: { word: BadgeWord | null | undefined }) {
  if (!word) return null;
  return <Pill tone={OUTCOME_TONE[word]} title={`Assessment: ${OUTCOME_WORDS[word].toLowerCase()}`}><span data-assessment-badge={word}>{OUTCOME_WORDS[word]}</span></Pill>;
}
