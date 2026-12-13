// PL-17 (R1.80, UX-12, CR-360): the family's client questionnaire in a real browser, as the client, on the finished story.
//  * API: every part that is not a repeating list or a relative holds at most 5 questions; each relative is one part.
//  * 375 px (a phone): every part opens by its ?part= address, its page line keeps the same total N throughout (QA-388),
//    shows at most 5 questions on a part that is not a list or a relative, never scrolls sideways; axe-core (WCAG 2.2 AA)
//    finds nothing serious or critical on the first parts, a relative's part and a list's part.
//  * 1024 and 1440 px: the first part and a relative's part, the same N, no sideways scroll, axe the same.
// Nothing is saved (the walk only opens parts). The story is loaded here (reset first) unless the copy already holds a
// done one. No model call (US$0). Never the demo.
//   zsh studio/tools/isolated.sh rt_pl17 4430 start && tsx studio/tests/check_pl17_grouping_browser.ts 4430
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { personRank } from "../engine/runtime/person-rank.ts"; // QA439-DECIDERS-FIRST: the page's own order

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PORT = Number(process.argv[2] ?? 4430), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: this check may reset the demo and load the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
const CLIENT = "user-P", AUTHOR = "user-A", BOXES = 5;
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, actor = AUTHOR) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));

// 1. The finished story.
let story = (await call("GET", "/demo/status")).body?.story ?? null;
if (story?.state !== "done" || !story?.cases?.family) {
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  ok("PL17-B0 setup: the demo resets and the finished story starts", reset.status < 300 && started.status === 202, [reset.status, started.status]);
  // Wait on the story's own state, read in the page by the browser's polling (LR-151: no fixed sleep).
  const w = await b.newPage();
  await w.goto(`${BASE}/`);
  // waitForFunction does not await a promise its predicate returns, so each poll starts one read and the predicate
  // answers from the last read that came back.
  await w.waitForFunction((actor) => {
    const g = window as unknown as { pl17?: { busy: boolean; state?: string } };
    const st = (g.pl17 ??= { busy: false });
    if (!st.busy) {
      st.busy = true;
      fetch("/api/demo/status", { headers: { "x-actor": actor } }).then((r) => r.json()).then((j) => { st.state = j?.story?.state; }, () => undefined).finally(() => { st.busy = false; });
    }
    return !!st.state && st.state !== "running";
  }, AUTHOR, { timeout: 900_000, polling: 2000 }).catch((e) => console.log(`      wait: ${String(e).split("\n")[0]}`));
  await w.close();
  story = (await call("GET", "/demo/status")).body?.story ?? null;
}
const caseId: string | null = story?.cases?.family ?? null;
ok("PL17-B1 setup: the finished story is done and names its family case", story?.state === "done" && !!caseId, story?.error ?? story?.state);
if (!caseId) { await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }

// 2. The client's view, by the API.
type Part = { subjectId: string; section: string; title: string; topic?: string; group: unknown; questions: { fact: string; hidden: boolean; group: string | null }[] };
const view = (await call("GET", `/runtime/cases/${caseId}/questionnaire`, undefined, CLIENT)).body as { sections: Part[]; case: { people: { subject_id: string; role: string }[] } } | null;
// In the page's order (web/src/runtime/questionnaire.tsx byPerson, the client's: engine/runtime/person-rank.ts): person by
// person, a relative right after their person, the application after the principal and theirs (QA439-DECIDERS-FIRST).
const at = personRank((view?.case.people ?? []).map((x) => ({ id: x.subject_id, role: x.role })));
const parts = [...(view?.sections ?? [])].sort((a, b) => at(a.subjectId) - at(b.subjectId));
const relative = (p: Part) => p.subjectId.includes("/"), list = (p: Part) => !!p.group;
ok("PL17-A1 the client reads their questionnaire", parts.length > 0, parts.length);
const long = parts.filter((p) => !list(p) && !relative(p) && p.questions.length > BOXES);
ok(`PL17-A2 every part that is not a repeating list or a relative holds at most ${BOXES} questions`, long.length === 0, long.map((p) => `${p.title}: ${p.questions.length}`));
const rel = [...new Set(parts.filter(relative).map((p) => p.subjectId))];
// QA-1127: a relative is one topic (their pages hold at most 5 boxes each, check_qa1127_topics_browser.ts).
ok("PL17-A3 each relative is one topic", rel.length > 0 && rel.every((id) => new Set(parts.filter((p) => p.subjectId === id).map((p) => p.topic)).size === 1), rel.map((id) => parts.filter((p) => p.subjectId === id).length));
const over = parts.filter((p) => p.questions.length > BOXES).map((p) => `${list(p) ? "list" : "relative"} ${p.title}: ${p.questions.length}`);
console.log(`      parts ${parts.length}; over ${BOXES} questions (lists and relatives, kept whole): ${over.length} — ${over.join("; ")}`);

// 3. The browser.
const errors: string[] = [];
async function open(p: Page, n: number) {
  await p.goto(`${BASE}/cases/${caseId}/questionnaire?part=${n}`);
  // QA-1127: the page line names whom and the topic (no page count); its data gives the page's place and the total.
  await p.locator(`main [data-part="${n}"]`).waitFor({ timeout: 20_000 });
  const total = Number(await p.locator("main [data-part]").first().getAttribute("data-parts"));
  const boxes = await p.locator('form [id^="f-"]:not([id$="-note"]):not([id$="-countries"])').evaluateAll((xs) => xs.filter((x) => !x.closest("section[aria-label^='Entry']")).length);
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  return { total, boxes, sideways };
}
async function axe(p: Page, name: string) {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe-core (WCAG 2.2 AA) finds nothing serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
}
const firstRelative = parts.findIndex(relative) + 1, firstList = parts.findIndex((p) => list(p) && !relative(p)) + 1;
for (const [W, H] of [[375, 812], [1024, 768], [1440, 900]] as const) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), CLIENT);
  const walk = W === 375 ? parts.map((_, i) => i + 1) : [1, firstRelative];
  const totals = new Set<number>(), tooMany: string[] = [], wide: number[] = [];
  for (const n of walk) {
    const r = await open(p, n), part = parts[n - 1];
    totals.add(r.total);
    if (!list(part) && !relative(part) && r.boxes > BOXES) tooMany.push(`${n} ${part.title}: ${r.boxes}`);
    if (r.sideways > 0) wide.push(n);
    if (n === 1 || n === firstRelative || (W === 375 && (n === 2 || n === 3 || n === firstList))) await axe(p, `PL17-W ${W}px part ${n} (${part.title})`);
  }
  ok(`PL17-W ${W}px: the page total (the page line's data) keeps N = ${parts.length} on every part opened (${walk.length})`, totals.size === 1 && totals.has(parts.length), [...totals]);
  if (W === 375) ok(`PL17-W 375px: every part that is not a list or a relative shows at most ${BOXES} questions`, tooMany.length === 0, tooMany);
  ok(`PL17-W ${W}px: no part scrolls sideways`, wide.length === 0, wide);
  await ctx.close();
}
ok("PL17-W no page error on the walk", errors.length === 0, errors);
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
