// R1.80 GJ11-SCREENS (P-1100): answer and confirm a case's questionnaire through the screens, as a case officer does it,
// for GJ11 and, after it, GJ5. Nothing here writes by the API or SQL: each answer is typed in the Agent view's own Add or
// Edit dialog (web/src/runtime/questionnaire.tsx AgentSection, EditDialog), "None apply" and "Add an entry" are pressed
// on the section, an answer the officer recorded for the client is re-confirmed by the client on their own questionnaire
// ("This is right", RecordedForYou), and each section is confirmed with its "Confirm section" button. The questions and
// what is still missing are READ from the case's own views (GET …/questionnaire?mode=agent, GET …/forms): reading is
// allowed; only the typing decides. Values are Sample (acceptance/lib/m3.ts `sample`, read only; never a real person).
// Places are found by their hooks and names (data-tab, the answer line's id, the dialog's role and its "Save"), never by
// position. With the case tabs (UI-9, #7732) the Agent view is on the People tab; without them it is on the one page.
import type { Page } from "playwright";
import { ADDRESS_BOXES } from "../../contracts/runtime.ts";

export type Read = (path: string, actor: string) => Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- views read loosely, as in the other checks
export type Q = { subjectId: string; fact: string; label: string; value_type: string; required: boolean; hidden: boolean; group: string | null; collected_from: string;
  shape: { datePrecision: string; phone: boolean; maxLength: number }; options: { key: string; label?: string }[] | null; countries?: string[] | null;
  answer: { id: string; value: unknown; confirmed: boolean; awaits_client?: boolean; problems: string[] } | null;
  rows: { row: string; index: number; answer: { id: string; value: unknown; confirmed?: boolean; awaits_client?: boolean; problems?: string[] } | null }[] };
export type Section = { subjectId: string; section: string; title: string; about_label: string; questions: Q[]; missing: string[];
  group: { required: boolean; rows: number; none_apply: { id: string; value: boolean } | null } | null };
export type FillOptions = {
  caseId: string; officer: string; client: string; read: Read;
  /** The Sample value for a question (m3's `sample` by default, given by the caller so this file keeps no copy of it). */
  valueFor: (q: Q) => unknown;
  /** A value the release's own checks refuse (a UCI is digits only) is typed again as this, once. */
  retry?: string;
  log?: (line: string) => void;
  /** At most this many passes (an answer can open a new question). */
  passes?: number;
};
export type FillResult = { typed: number; retyped: number; noneApply: number; reconfirmed: number; confirmedSections: number; left: string[]; refused: string[] };

/** The case page's tab (UI-9): opens it by its tab when the page has tabs; without tabs every section is on one page. */
export async function openCaseTab(page: Page, caseId: string, key: "overview" | "people" | "documents" | "forms" | "review" | "submission" | "notes"): Promise<void> {
  if (!new URL(page.url()).pathname.startsWith(`/cases/${caseId}`)) { await page.goto(`/cases/${caseId}`); await page.waitForLoadState("networkidle"); }
  const tab = page.locator(`[data-case-tab="${key}"]`).first();
  if (await tab.count()) { await tab.click(); await page.locator(`[data-case-tab="${key}"][aria-current=page]`).first().waitFor({ timeout: 20_000 }); }
  await page.waitForLoadState("networkidle");
}

/** The id of one answer's line in the officer's section (questionnaire.tsx lineId, the same rule). */
export const lineId = (subjectId: string, fact: string, row?: string) => `a-${subjectId}-${fact.replace(/[^a-z0-9_]/gi, "-")}${row ? `-${row}` : ""}`;

const questions = (v: { sections?: Section[] } | null) => (v?.sections ?? []).flatMap((s) => s.questions.map((q) => ({ q, s })));
export const agentView = (o: Pick<FillOptions, "read" | "caseId" | "officer">) => o.read(`/runtime/cases/${o.caseId}/questionnaire?mode=agent`, o.officer) as Promise<{ case: { id: string }; sections: Section[] }>;

/** Opens the Agent view on a person's tab ("Whose answers"). */
async function personTab(page: Page, caseId: string, subjectId: string) {
  // On the tab layout a tab once seen stays mounted but hidden: judge by what a person sees, not by what exists.
  if (!(await page.locator(`[data-tab="${subjectId}"]:visible`).count())) await openCaseTab(page, caseId, "people");
  const t = page.locator(`[data-tab="${subjectId}"]:visible`).first();
  await t.waitFor({ timeout: 20_000 });
  if ((await t.getAttribute("data-state")) !== "active") { await t.click(); await page.locator(`[data-tab="${subjectId}"][data-state=active]`).waitFor({ timeout: 10_000 }); }
}

/** Types `value` into the open edit dialog by what the dialog shows (its own controls), then presses Save. Returns null when
 *  the dialog closed (saved), else the dialog's own words (the answer was refused, the dialog is cancelled). */
async function typeAndSave(page: Page, value: unknown): Promise<string | null> {
  const dlg = page.getByRole("dialog").last();
  await dlg.waitFor({ timeout: 10_000 });
  const field = dlg.locator("#edit-field").first();
  const tag = (await field.evaluate((e) => e.tagName)).toLowerCase();
  if (tag === "select") {
    const keys = await field.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean));
    await field.selectOption(keys.includes(String(value)) ? String(value) : keys[0]);
  } else if (tag === "input" || tag === "textarea") {
    await field.fill(String(value));
  } else {
    const radios = field.locator("input[type=radio]");
    const boxes = field.locator("input[type=checkbox]");
    const typed = field.locator("label:has(input:not([type=radio]):not([type=checkbox]))");
    if (await radios.count()) {
      const want = field.locator(`input[type=radio][value="${String(value)}"]`);
      await ((await want.count()) ? want : radios.first()).check();
    } else if (await typed.count()) {
      const parts = partsOf(value);
      for (let i = 0; i < (await typed.count()); i++) {
        const l = typed.nth(i), name = (await l.innerText()).split("\n")[0].replace(/^(From|To): /, "").trim(), v = parts[name];
        if (v !== undefined) await l.locator("input").first().fill(v);
      }
    } else if (await boxes.count()) {
      const want = Array.isArray(value) ? value.map(String) : [];
      if (!want.length) await boxes.first().check();
      for (const k of want) { const b = field.locator(`input[type=checkbox][value="${k}"]`); if (await b.count()) await b.check(); }
    }
  }
  // The save's own answer decides (a busy copy can take many seconds): a refusal keeps the dialog open with its words.
  const saved = page.waitForResponse((r) => r.request().method() === "PUT" && /\/runtime\/cases\/[^/]+\/answers\//.test(new URL(r.url()).pathname), { timeout: 60_000 }).catch(() => null);
  await dlg.getByRole("button", { name: "Save", exact: true }).click();
  const res = await saved;
  const closed = await dlg.waitFor({ state: "detached", timeout: res?.ok() ? 30_000 : 5_000 }).then(() => true, () => false);
  if (closed) return null;
  const words = `${res ? `HTTP ${res.status()}` : "no answer from the server in 60 s"}: ${(await dlg.innerText()).replace(/\s+/g, " ").slice(0, 300)}`;
  await dlg.getByRole("button", { name: "Cancel" }).click();
  return words;
}

/** The boxes of a value asked in parts, by the label each box shows (questionnaire.tsx QuestionField). */
function partsOf(value: unknown): Record<string, string> {
  if (typeof value === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(value)) {
    const [y, m, d] = value.split("-");
    return { Year: y, Month: String(Number(m)), ...(d ? { Day: String(Number(d)) } : {}) };
  }
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>, out: Record<string, string> = {};
    if ("country_code" in o || "number" in o) { out["Country code"] = String(o.country_code ?? ""); out.Number = String(o.number ?? ""); }
    if ("family_name" in o || "given_names" in o) { out["Family name"] = String(o.family_name ?? ""); out["Given names"] = String(o.given_names ?? ""); }
    for (const [key, label] of ADDRESS_BOXES) if (o[key] !== undefined) out[label] = String(o[key]);
    return out;
  }
  return {};
}

/** What answerByScreens says for a question a rule hides now. */
export const HIDDEN = "not asked now (a rule hides it)";
/** One answer through the Agent view: the person's tab, the line's Add or Edit button, the dialog, Save. Returns null when
 *  saved, else the dialog's words. Used by the fill below and by a journey that changes one fact. */
export async function answerByScreens(page: Page, caseId: string, q: Pick<Q, "subjectId" | "fact">, value: unknown, row?: string): Promise<string | null> {
  await personTab(page, caseId, q.subjectId);
  const line = page.locator(`[id="${lineId(q.subjectId, q.fact, row)}"]`);
  // An earlier answer can hide a question (a rule: "Not asked now"); its line then has no id, and nothing is typed.
  await page.waitForLoadState("networkidle");
  if (!(await line.count())) return HIDDEN;
  await line.scrollIntoViewIfNeeded();
  await line.getByRole("button", { name: /^(Add|Edit) / }).click();
  return typeAndSave(page, value);
}

/** "Confirm section" on one section of a person's tab, by its own button; waits for the server's toast. */
export async function confirmSectionByScreens(page: Page, caseId: string, subjectId: string, section: string): Promise<boolean> {
  await personTab(page, caseId, subjectId);
  const sec = page.locator(`section[id="s-${subjectId}-${section}"]`);
  const b = sec.getByRole("button", { name: "Confirm section" });
  if (!(await b.count()) || !(await b.isEnabled())) return false;
  const answered = page.waitForResponse((r) => r.url().includes(`/sections/${section}/confirm`) && r.request().method() === "POST", { timeout: 20_000 });
  await b.click();
  return (await answered).ok();
}

/** What the case's forms still wait on (GET …/forms): `${subject}|${fact}` for every fact not answered, not confirmed or
 *  needing a fix; a mandatory box no answer fills ("left empty on the form") is said on Ready to file, not here (m3's rule). */
async function waitingFacts(o: FillOptions): Promise<Set<string>> {
  const forms = ((await o.read(`/runtime/cases/${o.caseId}/forms`, o.officer))?.forms ?? []) as { applies: boolean; readiness: { missing: { fact: string; subject?: string; reason: string }[] } }[];
  return new Set(forms.filter((f) => f.applies).flatMap((f) => f.readiness.missing.filter((m) => m.reason !== "left empty on the form" && m.fact && m.subject).map((m) => `${m.subject}|${m.fact}`)));
}

/** Answers every fact the case's forms wait on and every required question still open, through the Agent view; "None apply"
 *  on a required list with no entry; the client re-confirms on their own questionnaire what the officer recorded for them;
 *  then every section with something to confirm is confirmed. Repeats while an answer opens a new question. */
export async function fillByScreens(officerPage: Page, clientPage: Page, o: FillOptions): Promise<FillResult> {
  const log = o.log ?? (() => {});
  const res: FillResult = { typed: 0, retyped: 0, noneApply: 0, reconfirmed: 0, confirmedSections: 0, left: [], refused: [] };
  await openCaseTab(officerPage, o.caseId, "people");
  for (let pass = 0; pass < (o.passes ?? 4); pass++) {
    const waiting = await waitingFacts(o);
    const v = await agentView(o);
    const open = questions(v).filter(({ q }) => !q.hidden && (q.required || waiting.has(`${q.subjectId}|${q.fact}`)));
    const todo = open.filter(({ q }) => !q.group && (!q.answer || (q.answer.problems ?? []).length) && !(q.fact === "person.date_of_birth" && !q.subjectId.includes("/")));
    const rows = open.filter(({ q }) => q.group).flatMap(({ q, s }) => q.rows.filter((r) => !r.answer || (r.answer.problems ?? []).length).map((r) => ({ q, s, r })));
    const lists = (v.sections ?? []).filter((s) => s.group?.required && s.group.rows === 0 && !s.group.none_apply);
    log(`pass ${pass + 1}: ${todo.length} answers, ${rows.length} entry answers, ${lists.length} lists to say "none apply"; the forms wait on ${waiting.size} facts`);
    if (!todo.length && !rows.length && !lists.length && !waiting.size) break;
    for (const s of lists) {
      await personTab(officerPage, o.caseId, s.subjectId);
      const b = officerPage.locator(`section[id="s-${s.subjectId}-${s.section}"]`).getByRole("button", { name: /^None apply/ });
      if (await b.count()) { await b.click(); await officerPage.waitForLoadState("networkidle"); res.noneApply++; }
    }
    for (const { q } of todo) {
      const value = o.valueFor(q);
      let words = await answerByScreens(officerPage, o.caseId, q, value);
      if (words === HIDDEN) continue;
      if (words) { res.refused.push(`${q.subjectId}|${q.fact}: ${words}`); continue; }
      res.typed++;
      // A Sample text the release's checks refuse (its own problem on the line) is typed again as digits, once (m3's rule).
      if (o.retry && value === "SAMPLE") {
        const now = questions(await agentView(o)).find((x) => x.q.subjectId === q.subjectId && x.q.fact === q.fact)?.q;
        if ((now?.answer?.problems ?? []).length) { words = await answerByScreens(officerPage, o.caseId, q, o.retry); if (!words) res.retyped++; }
      }
    }
    for (const { q, r } of rows) {
      const words = await answerByScreens(officerPage, o.caseId, q, o.valueFor(q), r.row);
      if (words === HIDDEN) continue;
      if (words) res.refused.push(`${q.subjectId}|${q.fact} (entry ${r.index + 1}): ${words}`); else res.typed++;
    }
    // Nothing more to type and the forms still wait: the rest is the client's re-confirm and the officer's Confirm section.
    if (!todo.length && !rows.length && !lists.length) {
      res.reconfirmed += await reconfirmAsClient(clientPage, o);
      res.confirmedSections += await confirmAll(officerPage, o);
      const still = await waitingFacts(o);
      if (!still.size) break;
      if (pass === (o.passes ?? 4) - 1) res.left = [...still];
    }
  }
  res.reconfirmed += await reconfirmAsClient(clientPage, o);
  res.confirmedSections += await confirmAll(officerPage, o);
  res.left = [...(await waitingFacts(o))];
  return res;
}

/** The client opens their own questionnaire and presses "This is right" on each answer the officer recorded for them. */
async function reconfirmAsClient(page: Page, o: FillOptions): Promise<number> {
  const waits = questions(await o.read(`/runtime/cases/${o.caseId}/questionnaire?mode=agent`, o.officer)).some(({ q }) => [q.answer, ...q.rows.map((r) => r.answer)].some((a) => a?.awaits_client));
  if (!waits) return 0;
  await page.goto(`/cases/${o.caseId}/questionnaire`);
  await page.waitForLoadState("networkidle");
  let n = 0;
  for (let guard = 0; guard < 400; guard++) {
    const b = page.getByRole("button", { name: /^This is right: / }).first();
    if (!(await b.count())) break;
    const done = page.waitForResponse((r) => /\/answers\/[^/]+\/reconfirm$/.test(new URL(r.url()).pathname) && r.request().method() === "POST", { timeout: 20_000 });
    await b.click();
    if ((await done).ok()) n++; else break;
    await page.waitForLoadState("networkidle");
  }
  return n;
}

/** Confirm section on every section that has an answer on the officer's Confirm list, person by person. */
async function confirmAll(page: Page, o: FillOptions): Promise<number> {
  const v = await agentView(o);
  // An answer is on the list until it is confirmed (a "none apply" says so by its status); one waiting for the client is not.
  type A = { confirmed?: boolean; status?: string; awaits_client?: boolean } | null | undefined;
  const open = (a: A) => !!a && !a.awaits_client && !(a.confirmed ?? a.status === "VERIFIED");
  const toConfirm = (v.sections ?? []).filter((s) => [...s.questions.flatMap((q) => [q.answer, ...q.rows.map((r) => r.answer)]), s.group?.none_apply as A].some((a) => open(a as A)));
  let n = 0;
  for (const s of toConfirm) if (await confirmSectionByScreens(page, o.caseId, s.subjectId, s.section)) n++;
  return n;
}
