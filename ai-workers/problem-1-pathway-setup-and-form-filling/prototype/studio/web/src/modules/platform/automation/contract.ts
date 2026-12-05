// PF-20s (R1.36; concept screens/R1.36-PF-20s; AG-16-50, AG-16-51): the Automatic messages page's and Advanced → Timings'
// shapes and words, on FO-12b's routes (api/src/front-office/automation/recipes/routes.ts, kept stable for this row):
//   GET   /api/front-office/automation/recipes                       every registered recipe of every module (the engine's recipes())
//   POST  /api/front-office/automation/recipes/:key/on | /off        off ends its runs and cancels queued steps (check_pf20_engine DW4)
//   PATCH /api/front-office/automation/recipes/:key/steps/:position  { delayMinutes?, mode? }
// All need agent/template:configure. The three labels are AG-16-50's; the enums stay internal.

export const CONFIGURE_KEY = "agent/template:configure";
export const RECIPES_PATH = "/front-office/automation/recipes";
export const PAGE_PATH = "/platform/automatic-messages";
export const TIMINGS_PATH = "/platform/advanced/timings";
export const BOOKING_TIMINGS_PATH = "/front-office/settings/timings";

export type StepMode = "AUTO" | "ASK" | "OFF";
export type RecipeStep = { position: number; delayMinutes: number; class: "SERVICE" | "MARKETING"; mode: StepMode; subject: string };
export type Recipe = { key: string; module: string; label: string; description: string | null; registered: boolean; on: boolean; running: number; updatedAt: string; steps: RecipeStep[] };
export type SwitchResult = { key: string; on: boolean; endedRuns: number; cancelledSteps: number };

/** The row's choice (concept BR-2), derived from the stored state, never kept in the browser. */
export type Choice = "AUTO" | "ASK" | "OFF" | "MIXED";
export const CHOICES = [
  { value: "AUTO", label: "Send automatically" },
  { value: "ASK", label: "Ask me first" },
  { value: "OFF", label: "Off" },
] as const satisfies readonly { value: Exclude<Choice, "MIXED">; label: string }[];
/** Lead 26 on #5118 (Question 1): Ask me first is shown, not selectable, until held messages can be approved (PF-20 part 2). */
export const ASK_NOT_YET = "Coming soon: messages can't be held for approval yet. Until then, choose Send automatically or Off.";

export function choiceOf(r: Pick<Recipe, "on" | "steps">): Choice {
  if (!r.on || r.steps.every((s) => s.mode === "OFF")) return "OFF";
  if (r.steps.every((s) => s.mode === "AUTO")) return "AUTO";
  if (r.steps.every((s) => s.mode === "ASK")) return "ASK";
  return "MIXED";
}

/** Module labels a person reads; an unknown module shows its own key in words (concept BR-1). */
const MODULES: Record<string, string> = { fo: "Leads and prospects" };
export const moduleLabel = (m: string) => MODULES[m] ?? m.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** A wait in plain words: whole days, else whole hours, else minutes. */
export function waitWords(minutes: number): string {
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
  if (minutes === 0) return "at once";
  if (minutes % 1440 === 0) return n(minutes / 1440, "day");
  if (minutes % 60 === 0) return n(minutes / 60, "hour");
  return n(minutes, "minute");
}

/** One plain sentence for the row (concept BR-6): every wait counts from the start (the engine's delayMinutes). */
export function timingSentence(steps: Pick<RecipeStep, "delayMinutes">[]): string {
  const parts = [...steps].sort((a, b) => a.delayMinutes - b.delayMinutes).map((s) => s.delayMinutes === 0 ? "at once" : `${waitWords(s.delayMinutes)} after the start`);
  if (!parts.length) return "Sends nothing.";
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, then ${parts[parts.length - 1]}`;
  return `Sent ${joined}.`;
}

/** Timings' units (concept BR-8). */
export const UNITS = [{ value: "minutes", label: "minutes", per: 1 }, { value: "hours", label: "hours", per: 60 }, { value: "days", label: "days", per: 1440 }] as const;
export type Unit = (typeof UNITS)[number]["value"];
export const MAX_MINUTES = 365 * 1440;
export function toDraft(minutes: number): { amount: string; unit: Unit } {
  if (minutes > 0 && minutes % 1440 === 0) return { amount: String(minutes / 1440), unit: "days" };
  if (minutes > 0 && minutes % 60 === 0) return { amount: String(minutes / 60), unit: "hours" };
  return { amount: String(minutes), unit: "minutes" };
}
/** The draft in minutes, or null when it is not a whole number of at least 0. */
export function fromDraft(d: { amount: string; unit: Unit }): number | null {
  const t = d.amount.trim();
  if (!/^\d{1,9}$/.test(t)) return null;   // break MI-4: a long whole number reaches the 365-day rule's words
  return Number(t) * UNITS.find((u) => u.value === d.unit)!.per;
}
/** Concept BR-8 and challenge M4: each wait is a whole number, at most 365 days, and at least the wait of the message before it. */
export function waitProblems(minutes: (number | null)[]): (string | null)[] {
  return minutes.map((m, i) => {
    if (m === null) return "Enter a whole number, 0 or more.";
    if (m > MAX_MINUTES) return "At most 365 days.";
    const before = i > 0 ? minutes[i - 1] : null;
    // break MI-4: no order words beside a refused wait
    if (before !== null && before !== undefined && before <= MAX_MINUTES && m < before) return `Must be at least the wait of message ${i} (${waitWords(before)}).`;
    return null;
  });
}

/** Review r1 I1, I2: which steps to save and in what order. Only a step whose wait differs from what the form started with
 *  (`base`) is sent, so a value another person saved meanwhile is never overwritten by an untouched field. Shortened waits go
 *  first to last, then lengthened ones last to first: with `base` and `target` both in send order, every stored state in
 *  between stays in send order too, so a save that fails part-way never leaves a message ahead of the one before it. */
export function savePlan(base: number[], target: number[]): number[] {
  const idx = target.map((_, i) => i).filter((i) => target[i] !== base[i]);
  return [...idx.filter((i) => target[i] < base[i]), ...idx.filter((i) => target[i] > base[i]).reverse()];
}
