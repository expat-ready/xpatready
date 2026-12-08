// IR-10 (investor-ready audit fix 10, screen 10): one status per form under Prepare application. The row used to carry up
// to five chips side by side ("Checked copy, not for filing" · "Facts confirmed" · "Validate before filing" · the
// read-back pill · "n mandatory form fields left empty"); it now says one status, its parts joined by " · " in the order a
// person acts on them, and the evidence behind each part sits in the row's Evidence drawer. The words are the ones the row
// said before (tests and QA-229, QA-318 keep them): "Ready to file" is never a form's word, only the filing's.
// Pure, no React: tests/check_ir10_form_status.ts runs it on plain data.
import type { CaseForm } from "../../../contracts/runtime.ts";

export type StatusTone = "ok" | "info" | "warn" | "neutral";
export type FormStatus = { parts: string[]; tone: StatusTone };

const WORST: StatusTone[] = ["neutral", "ok", "info", "warn"];
const worst = (a: StatusTone, b: StatusTone) => (WORST.indexOf(b) > WORST.indexOf(a) ? b : a);

/** The form's one status. `facts` counts the facts still to answer or confirm (cardFacts), `emptyFields` the mandatory form
 *  fields a copy made now leaves empty. */
export function formStatus(f: Pick<CaseForm, "applies" | "for_filing" | "trial_passed" | "needs_validate" | "copies">, facts: number, emptyFields: number): FormStatus {
  if (!f.applies) return { parts: ["No longer applies"], tone: "neutral" };
  const parts: string[] = [];
  let tone: StatusTone = "ok";
  const add = (p: string, t: StatusTone) => { parts.push(p); tone = worst(tone, t); };
  const latest = f.copies[0];
  // What a copy of this form is for.
  if (!f.for_filing) add("Copy, not for filing", "info");
  else if (!f.trial_passed) add("Checked copy, not for filing", "warn");
  // Its facts (QA-229: a form says "Facts confirmed"; QA-318: never over a fact still to answer).
  const validatedNow = !!latest?.validated?.current;
  if (facts) add(`${facts} fact${facts === 1 ? "" : "s"} to answer or confirm before filing`, "warn");
  else if (f.for_filing && f.needs_validate && !validatedNow) add("Validate before filing", "warn");
  else add("Facts confirmed", "ok");
  if (emptyFields) add(`${emptyFields} mandatory form field${emptyFields === 1 ? "" : "s"} left empty`, "warn");
  // C-9 (BK-19): a barcode form's read-back, when there is one.
  if (f.for_filing && f.needs_validate && latest?.status === "GENERATED") {
    const v = latest.validated;
    const notCounted = !!v && !v.current && v.barcodes?.matched !== true;
    if (v && notCounted && !latest.validated_elsewhere) add("Read back, not validated", "warn");
    else if (v && (v.current || !latest.validated_elsewhere)) add(v.words, v.current ? "ok" : "warn");
    else if (latest.validated_elsewhere) add(latest.validated_elsewhere, "warn");
  }
  return { parts, tone };
}
