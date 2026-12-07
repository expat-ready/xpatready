// IR-6 (concept screens/IR-6/concept.md, BR-1 to BR-4, BR-8): the case page's Overview rules, pure, so the browser test
// and the unit check read the same words. The Overview only re-shows what the server already says: the readiness figure
// and its filing states (C7.10), the client card's state (QA-427, client-card.ts), the stage deadline (CS-DL1) and the
// open government steps' due dates with the server's own days left (CS-DL3). Nothing here works a figure or a date out.
import type { ClientCardState } from "./client-card.ts";

type Person = { role: string; label: string };

/** BR-1: "<client> family · <program>" when the case has more than one person and the client is a person, else
 *  "<client> · <program>"; no program name read yet → the client's name alone (never the case number or a reference). */
export function caseTitle(i: { client: string | null; people: Person[]; personClient: boolean; program: string | null }): string {
  const who = i.client?.trim() || "Client not named yet";
  const many = i.people.filter((p) => p.role !== "case").length > 1;
  const name = many && i.personClient && i.client?.trim() ? `${who} family` : who;
  return i.program?.trim() ? `${name} · ${i.program.trim()}` : name;
}

const ROLE_ONE: Record<string, [string, string]> = { spouse_or_partner: ["Partner", "Partners"], child: ["child", "children"], dependent_child: ["child", "children"] };
/** BR-8: the people by role in one line: the principal by name, then the others counted by role ("Client A, Partner,
 *  2 children"). A role the words above do not name reads in the release's words (`role_label`), lower case. */
export function peopleLine(people: (Person & { role_label?: string | null })[]): string {
  const rest = people.filter((p) => p.role !== "case");
  const principal = rest.find((p) => p.role === "principal");
  const counts = new Map<string, { n: number; one: string; many: string }>();
  for (const p of rest) {
    if (p === principal) continue;
    const [one, many] = ROLE_ONE[p.role] ?? [(p.role_label ?? p.role.replace(/_/g, " ")).toLowerCase(), (p.role_label ?? p.role.replace(/_/g, " ")).toLowerCase()];
    const c = counts.get(one) ?? { n: 0, one, many }; c.n++; counts.set(one, c);
  }
  const parts = [...(principal ? [principal.label] : []), ...[...counts.values()].map((c) => (c.n === 1 ? c.one : `${c.n} ${c.many}`))];
  if (!parts.length) return "No people on this case yet";
  const first = parts[0];
  return [first.charAt(0).toUpperCase() + first.slice(1), ...parts.slice(1)].join(", ");
}

export type FigureLite = { state: "not_ready" | "attention" | "ready"; submitted?: boolean };
const STATE_ORDER: FigureLite["state"][] = ["ready", "attention", "not_ready"];
const STATE_WORDS: Record<FigureLite["state"], string> = { ready: "ready", attention: "need attention", not_ready: "not ready" };
/** BR-2: the filings counted by the server's own states, as words ("1 submitted · 2 ready · 1 not ready"); none → "". */
export function figureCounts(figures: FigureLite[]): string {
  const sub = figures.filter((f) => f.submitted).length;
  const parts = [sub ? `${sub} submitted` : ""];
  for (const s of STATE_ORDER) { const n = figures.filter((f) => !f.submitted && f.state === s).length; if (n) parts.push(`${n} ${s === "attention" && n === 1 ? "needs attention" : STATE_WORDS[s]}`); }
  return parts.filter(Boolean).join(" · ");
}

export type Due = { label: string; due: string; shown: string | null; missed: boolean; daysLeft: number | null; kind: "stage" | "step" };
/** BR-4: the nearest of the current stage's deadline and the open government steps' due dates (dates as the server sent
 *  them, "YYYY-MM-DD", compared as text: no date is worked out here); an equal date keeps the government step first. */
export function nearestDue(stage: { label: string; due: string | null; shown?: string | null; missed?: boolean } | null | undefined,
  steps: { words: string; due: string; shown: string | null; missed: boolean; daysLeft: number }[]): Due | null {
  const all: Due[] = [
    ...steps.map((s): Due => ({ label: s.words, due: s.due, shown: s.shown, missed: s.missed, daysLeft: s.daysLeft, kind: "step" })),
    ...(stage?.due ? [{ label: stage.label, due: stage.due, shown: stage.shown ?? null, missed: !!stage.missed, daysLeft: null, kind: "stage" as const }] : []),
  ];
  return all.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.kind === "step" ? -1 : 1))[0] ?? null;
}

/** BR-3 (review round 1, I2): the government step the Next step names: the earliest open step that is overdue or due
 *  today, read from the steps themselves, never from the nearest date overall (a missed stage deadline that falls earlier
 *  must not hide an overdue government letter). None → null. */
export function urgentStep(steps: { words: string; due: string; shown: string | null; missed: boolean; daysLeft: number }[]): Due | null {
  const hot = steps.filter((s) => s.missed || s.daysLeft <= 0).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))[0];
  return hot ? { label: hot.words, due: hot.due, shown: hot.shown, missed: hot.missed, daysLeft: hot.daysLeft, kind: "step" } : null;
}

export type NextStep = { key: "closed" | "step-due" | ClientCardState | "nothing"; words: string; button: { label: string; href: string } | null };
/** BR-3: the case's one next step, in this order: the case closed (`closed` is the sentence, "The case is withdrawn."); a government step due today or overdue; then the
 *  client card's state (client-card.ts), each with the section it is done in; "Nothing to do on this case now" only
 *  when none applies. The rule is the case's, never the viewer's. */
export function nextStepOf(i: { closed: string | null; stepDue: Due | null; card: ClientCardState; client: string | null; toConfirm: number; round: number | null }): NextStep {
  if (i.closed) return { key: "closed", words: i.closed, button: { label: "Open Decision and closing", href: "#case-decision-h" } };
  const d = i.stepDue;
  if (d?.kind === "step" && (d.missed || (d.daysLeft !== null && d.daysLeft <= 0)))
    return { key: "step-due", words: `Answer the ${d.label}: ${d.missed || (d.daysLeft ?? 0) < 0 ? "overdue" : "due today"}.`, button: { label: "Open Government steps", href: "#gov-steps-h" } };
  const who = i.client ?? "The client";
  switch (i.card) {
    case "loading": case "failed": return { key: i.card, words: "", button: null };
    case "submitted": return { key: "submitted", words: "Waiting for IRCC: every application is submitted.", button: { label: "Open Government steps", href: "#gov-steps-h" } };
    case "in-review": return { key: "in-review", words: `${i.round ? `Round ${i.round}` : "A review round"} is with the representative of record.`, button: { label: "Open Review", href: "#review-h" } };
    case "client-answers": return { key: "client-answers", words: `${who} answers on their phone, for everyone travelling.`, button: null };
    case "confirm": return { key: "confirm", words: `Confirm the answers (${i.toConfirm} to confirm, in the Agent view).`, button: { label: "Confirm the answers", href: "#agent-view" } };
    case "approved": return { key: "approved", words: "Ready to file, then Record the submission.", button: { label: "Ready to file", href: "#readiness-h" } };
    case "prepare": return { key: "prepare", words: "Prepare the forms and send them for review.", button: { label: "Prepare the forms", href: "#forms-h" } };
  }
  return { key: "nothing", words: "Nothing to do on this case now.", button: null };
}

/** BR-6: the index's sections, in page order (at most 8 links, one row). `target` is the element the link lands on. */
export const CASE_SECTIONS = [
  { key: "overview", label: "Overview", target: "overview" },
  { key: "people", label: "People", target: "people" },
  { key: "documents", label: "Documents", target: "documents" },
  { key: "forms", label: "Forms", target: "forms" },
  { key: "review", label: "Review", target: "review" },
  { key: "submission", label: "Submission and fees", target: "submission" },
  { key: "steps", label: "Steps", target: "steps" },
  { key: "notes", label: "Notes", target: "notes" },
] as const;
