// QA-1127 (PL-17, UX-12, BIC-19, BIC-10): the family's client questionnaire as topics, with pages of at most 5 answer
// boxes, in a real browser, as the client, on the finished story (product/screens/QA-1127/concept.md, "Targets").
//  * The overview counts topics ("x of N topics done"): N ≤ 70 (107 parts before), one row per topic, by person.
//  * Every page (375 px, all of them): at most 5 answer boxes unless it is a repeating list or one question heavier than
//    5 alone (an address, 7). Boxes are counted as drawn: each text box, list box or text area is one; a set of
//    choices (yes/no, radio) is one. The first page holds at most 5.
//  * Each page says whom it is about and its topic, never a page count (Lead 7's condition); the totals never move while the
//    client opens pages; no sideways scroll; axe-core (WCAG 2.2 AA) finds nothing serious or critical on the overview,
//    the first page and a relative's page, at 375, 1024 and 1440 px.
// Fail-before: on main e57e8e959 (before QA-1127) this check fails on the topic count (no topics line) and on 26 pages
// over 5 boxes (the first page: 10). Nothing is saved; no model call (US$0). Never the demo.
//   zsh studio/tools/isolated.sh scr_q1127 4440 start && tsx studio/tests/check_qa1127_topics_browser.ts 4440
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PORT = Number(process.argv[2] ?? 4440), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: this check may reset the demo and load the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
const CLIENT = "user-P", AUTHOR = "user-A", BOXES = 5, TOPICS = 70, PARTS_BEFORE = 107;
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown, actor = AUTHOR) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));

// 1. The finished story (loaded here unless the copy already holds a done one).
let story = (await call("GET", "/demo/status")).body?.story ?? null;
if (story?.state !== "done" || !story?.cases?.family) {
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  ok("QA1127-B0 setup: the demo resets and the finished story starts", reset.status < 300 && started.status === 202, [reset.status, started.status]);
  const w = await b.newPage();
  await w.goto(`${BASE}/`);
  // waitForFunction does not await a promise its predicate returns: each poll starts one read, the predicate answers
  // from the last read that came back (LR-151: no fixed sleep). A timeout fails loudly below (B1).
  await w.waitForFunction((actor) => {
    const g = window as unknown as { q1127?: { busy: boolean; state?: string } };
    const st = (g.q1127 ??= { busy: false });
    if (!st.busy) {
      st.busy = true;
      fetch("/api/demo/status", { headers: { "x-actor": actor } }).then((r) => r.json()).then((j) => { st.state = j?.story?.state; }, () => undefined).finally(() => { st.busy = false; });
    }
    return !!st.state && st.state !== "running";
  }, AUTHOR, { timeout: 900_000, polling: 2000 });
  await w.close();
  story = (await call("GET", "/demo/status")).body?.story ?? null;
}
const caseId: string | null = story?.cases?.family ?? null;
ok("QA1127-B1 setup: the finished story is done and names its family case", story?.state === "done" && !!caseId, story?.error ?? story?.state);
if (!caseId) { await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }

// 2. The client's view by the API: what each page is (list, one heavy question).
type Part = { subjectId: string; section: string; title: string; topic?: string; topic_title?: string; group: unknown; questions: { fact: string; hidden: boolean; value_type: string }[] };
const view = (await call("GET", `/runtime/cases/${caseId}/questionnaire`, undefined, CLIENT)).body as { sections: Part[] } | null;
const apiParts = view?.sections ?? [];
const apiTopics = new Set(apiParts.map((p) => `${p.subjectId}|${p.topic ?? p.section}`)).size;
ok(`QA1127-A1 the client's view gives every page a topic, and ${apiTopics} topics ≤ ${TOPICS} (${PARTS_BEFORE} parts before)`, apiParts.length > 0 && apiParts.every((p) => !!p.topic) && apiTopics <= TOPICS, { pages: apiParts.length, topics: apiTopics });

// 3. The browser.
const errors: string[] = [];
/** Boxes as drawn on the open page: every text box, list box and text area in a question; a set of choices counts one. */
/** A page count in any form: "(1 of 11)", "Part 3 of 170", "page 2 of 4", "2 of 4 pages". */
const PAGE_COUNT = /\(\d+ of \d+\)|\bparts? \d+ of \d+|\bpages? \d+ of \d+|\d+ of \d+ pages?\b/i;
async function measure(p: Page, n: number) {
  await p.goto(`${BASE}/cases/${caseId}/questionnaire?part=${n}`);
  await p.locator(`[data-part="${n}"]`).waitFor({ timeout: 20_000 });
  return p.evaluate(() => {
    const line = document.querySelector("[data-part]") as HTMLElement;
    const qs = [...document.querySelectorAll('form [id^="f-"]:not([id$="-note"]):not([id$="-countries"])')].filter((x) => !x.closest("section[aria-label^='Entry']"));
    const boxes = qs.map((q) => { const typed = q.querySelectorAll("input:not([type=radio]):not([type=checkbox]):not([type=hidden]), select, textarea").length + (q.matches("input:not([type=radio]):not([type=checkbox]), select, textarea") ? 1 : 0); return Math.max(1, typed); });
    return { line: line.innerText, heading: (document.querySelector("main h1") as HTMLElement | null)?.innerText ?? "", main: (document.querySelector("main") as HTMLElement).innerText, key: line.dataset.key ?? "", parts: Number(line.dataset.parts), boxes: boxes.reduce((a, x) => a + x, 0), questions: boxes.length, heavy: boxes.length === 1 && boxes[0] > 5,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
}
async function axe(p: Page, name: string) {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe-core (WCAG 2.2 AA) finds nothing serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
}
const pagesOver: string[] = [];
let firstPageBoxes = NaN, maxBoxes = 0;
for (const [W, H] of [[375, 812], [1024, 768], [1440, 900]] as const) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE); await p.evaluate((a) => localStorage.setItem("xr-actor", a), CLIENT);
  // The overview: topics counted, one row per topic.
  await p.goto(`${BASE}/cases/${caseId}/questionnaire`);
  const line = p.locator("[data-topics]");
  await line.waitFor({ timeout: 30_000 });
  const shown = Number(await line.getAttribute("data-topics")), rows = await p.locator("main li[data-topic]").count(), words = await line.innerText();
  ok(`QA1127-W ${W}px overview: "x of N topics done" with N = ${shown} ≤ ${TOPICS}, one row per topic (${rows})`, shown <= TOPICS && shown === apiTopics && rows === shown && /^\d+ of \d+ topics done$/.test(words), { shown, rows, words });
  ok(`QA1127-W ${W}px overview: topics only: no "parts done", no "Part n of N", no page count`, !/parts done|Part \d+ of \d+|pages? done|\d+ pages/i.test(await p.locator("main").innerText()));
  // Breaker B4 (round 1): a topic's state is words (Done, Not started, Optional, In progress, Check answers), never a count.
  const states = await p.locator("main li[data-topic]").allInnerTexts(), counted = states.filter((x) => /\d+ to answer|\d+ of \d+/.test(x));
  ok(`QA1127-W ${W}px overview: each topic's state is in words, never a count ("3 to answer")`, counted.length === 0, counted.slice(0, 3));
  await axe(p, `QA1127-W ${W}px overview`);
  // The page's own part by its key (the page orders parts person by person, not as the API lists them).
  const byKey = new Map<string, Part>(apiParts.map((x) => [`${x.subjectId}|${x.section}`, x]));
  const firstRelative = await (async () => { for (let n = 1; n <= apiParts.length; n++) { const r = await measure(p, n); if (r.key.includes("/")) return n; } return 1; })();
  const walk = W === 375 ? apiParts.map((_, i) => i + 1) : [1, firstRelative];
  const totals = new Set<number>(), wide: number[] = [], badLine: string[] = [], badHead: string[] = [];
  for (const n of walk) {
    const r = await measure(p, n), part = byKey.get(r.key);
    if (!part) { badLine.push(`${n}: no part for key ${r.key}`); continue; }
    totals.add(r.parts);
    if (r.sideways > 0) wide.push(n);
    // Whom and the topic: "<person> · <topic>", or a relative's topic alone (named for them); never a page count.
    if (/Part \d+ of|page \d+|\d+ of \d+/i.test(r.line) || (!part.subjectId.includes("/") && !r.line.includes(" · "))) badLine.push(`${n}: ${r.line}`);
    // Review I1 (round 1, 951783c33c): the heading said "Personal details (1 of 11)" under a line that left the count out;
    // the heading is the topic, and nothing on the page shows a page count.
    if (PAGE_COUNT.test(r.heading) || PAGE_COUNT.test(r.main)) badHead.push(`${n}: ${r.heading} | ${(r.main.match(PAGE_COUNT) ?? [""])[0]}`);
    if (r.heading !== (part.topic_title ?? part.title)) badHead.push(`${n}: heading "${r.heading}" is not the topic "${part.topic_title}"`);
    if (W === 375) {
      if (n === 1) firstPageBoxes = r.boxes;
      if (!part.group) maxBoxes = Math.max(maxBoxes, r.heavy ? 0 : r.boxes);
      if (!part.group && r.boxes > BOXES && !r.heavy) pagesOver.push(`${n} ${r.line}: ${r.boxes}`);
    }
    if (n === 1 || n === firstRelative) await axe(p, `QA1127-W ${W}px page ${n} (${r.line})`);
  }
  ok(`QA1127-W ${W}px: each page names whom and its topic, and never a page count (Lead 7: no "Part n of N", no "page i of k")`, badLine.length === 0, badLine.slice(0, 5));
  ok(`QA1127-W ${W}px: each page's heading is its topic and nothing on the page shows a page count (review I1: no "(i of k)")`, badHead.length === 0, badHead.slice(0, 5));
  ok(`QA1127-W ${W}px: the page total stays ${apiParts.length} on every page opened (${walk.length})`, totals.size === 1 && totals.has(apiParts.length), [...totals]);
  ok(`QA1127-W ${W}px: no page scrolls sideways`, wide.length === 0, wide);
  if (W === 375) {
    ok(`QA1127-W 375px: every page that is not a list holds at most ${BOXES} answer boxes, or one heavier question alone (largest ${maxBoxes})`, pagesOver.length === 0, pagesOver.slice(0, 8));
    ok(`QA1127-W 375px: the first page holds at most ${BOXES} boxes (10 before)`, firstPageBoxes <= BOXES, firstPageBoxes);
  }
  await ctx.close();
}
ok("QA1127-W no page error on the walk", errors.length === 0, errors);
console.log(`      counts: topics ${apiTopics} (parts before ${PARTS_BEFORE}); pages ${apiParts.length}; first page ${firstPageBoxes} boxes; largest non-list page ${maxBoxes}`);
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
