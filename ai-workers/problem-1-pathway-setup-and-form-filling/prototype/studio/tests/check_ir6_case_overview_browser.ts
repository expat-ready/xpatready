// IR-6 (concept product/screens/IR-6/concept.md, BR-1 to BR-8, walk S1-S6): the case page opens on its Overview (the title
// in words, the readiness ring from the server's lowest figure with the filings counted by state, one next step with one
// button, the nearest deadline, the people and notes line), then a sticky in-page index, then the panels in its order.
// First the Overview's rules as pure functions (a pass and a fail each), then the walk on an isolated copy at 1440 px as
// the case officer on the configured checkpoint's family case: a jump by the index (address, focus, current mark, never
// under the bars), a section's address on load and Back, a government step due yesterday moving the Next step and the
// deadline, the notes line before and after the staff sign-in, every panel's hooks kept, 1024 px and 375 px with axe.
// Loads the configured checkpoint when the copy has no case (about 2 minutes). No model call (US$0).
//   zsh studio/tools/isolated.sh screens_ir6 4446 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ir6_case_overview_browser.ts 4446 xr_studio_screens_ir6
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_ir6 4446 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright";
import { PORT, call, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { localDate } from "../api/src/platform/calendar/working-days.ts";
import { TIME_ZONE } from "../api/src/platform/settings.ts";
import { caseTitle, figureCounts, nearestDue, nextStepOf, peopleLine, urgentStep } from "../web/src/runtime/case-overview-rules.ts";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// ---------------------------------------------------------------- the rules (pure)
const fam = [{ role: "case", label: "Application" }, { role: "principal", label: "Client A" }, { role: "spouse_or_partner", label: "Partner" }, { role: "child", label: "Child 1" }, { role: "child", label: "Child 2" }];
ok("IR-6 BR-1 pass: a person client with more than one person reads \"<client> family · <program>\"", caseTitle({ client: "Client A", people: fam, personClient: true, program: "Visitor visa" }) === "Client A family · Visitor visa");
ok("IR-6 BR-1 fail: one person, or a company client, never says \"family\"; no program yet → the name alone, never a number or reference",
  caseTitle({ client: "Client A", people: fam.slice(0, 2), personClient: true, program: "Visitor visa" }) === "Client A · Visitor visa"
  && caseTitle({ client: "Sample Employer Ltd", people: fam, personClient: false, program: "LMIA" }) === "Sample Employer Ltd · LMIA"
  && caseTitle({ client: "Client A", people: fam, personClient: true, program: null }) === "Client A family" && caseTitle({ client: null, people: [], personClient: true, program: "Visitor visa" }) === "Client not named yet · Visitor visa");
ok("IR-6 BR-8 pass: the people in one line by role (\"Client A, Partner, 2 children\"); fail: none → \"No people on this case yet\"",
  peopleLine(fam) === "Client A, Partner, 2 children" && peopleLine([{ role: "case", label: "Application" }]) === "No people on this case yet", peopleLine(fam));
ok("IR-6 BR-2 pass: the filings counted by the server's states (\"1 submitted · 2 ready · 1 not ready\"); fail: none → nothing (never 0 %)",
  figureCounts([{ state: "ready", submitted: true }, { state: "ready" }, { state: "ready" }, { state: "not_ready" }]) === "1 submitted · 2 ready · 1 not ready" && figureCounts([]) === "" && figureCounts([{ state: "attention" }]) === "1 needs attention" && figureCounts([{ state: "attention" }, { state: "attention" }]) === "2 need attention");
const step = (due: string, daysLeft: number, missed = false) => ({ words: "Biometrics instruction letter", due, shown: null, missed, daysLeft });
const near = nearestDue({ label: "Apply by", due: "2027-03-01" }, [step("2027-02-01", 30), step("2027-01-05", 3)]);
ok("IR-6 BR-4 pass: the nearest of the stage deadline and the steps' due dates; an equal date keeps the government step",
  near?.due === "2027-01-05" && near.kind === "step" && nearestDue({ label: "Apply by", due: "2027-01-05" }, [step("2027-01-05", 3)])?.kind === "step" && nearestDue({ label: "Apply by", due: "2026-12-01" }, [step("2027-01-05", 3)])?.kind === "stage", near);
ok("IR-6 BR-4 fail: no stage date and no step → none (\"No deadline set\"); a stage with no due date is never a deadline", nearestDue(null, []) === null && nearestDue({ label: "Apply by", due: null }, []) === null);
const base = { closed: null, stepDue: null, card: "prepare" as const, client: "Client A", toConfirm: 0, round: null };
ok("IR-6 BR-3 pass: in order: a closed case, then a government step due or overdue, then the client card's state",
  nextStepOf({ ...base, closed: "The case is closed.", stepDue: urgentStep([step("2026-01-01", -2, true)]) }).words === "The case is closed."
  && nextStepOf({ ...base, stepDue: urgentStep([step("2026-01-01", -2, true)]) }).words === "Answer the Biometrics instruction letter: overdue."
  && nextStepOf({ ...base, stepDue: urgentStep([step("2026-01-01", 0)]) }).words === "Answer the Biometrics instruction letter: due today."
  && nextStepOf({ ...base, card: "confirm", toConfirm: 3 }).words === "Confirm the answers (3 to confirm, in the Agent view)." && nextStepOf({ ...base, card: "approved" }).button?.href === "#readiness-h");
ok("IR-6 BR-3 fail: a step due later never takes the Next step; a stage deadline never does; the client's turn has no button (the hand-off is in the card)",
  nextStepOf({ ...base, stepDue: urgentStep([step("2027-01-05", 3)]) }).key === "prepare" && urgentStep([step("2027-01-05", 3)]) === null
  && nextStepOf({ ...base, card: "client-answers" }).button === null);
// Review round 1, I2 (break I3): a missed stage deadline that falls earlier than an overdue government letter must not hide it.
const mixed = [step("2027-02-01", 30), step("2026-11-20", -5, true)];
ok("IR-6 BR-3 pass (review I2): a missed stage deadline earlier than an overdue letter: the Next step is still the letter",
  nearestDue({ label: "Apply by", due: "2026-10-01", missed: true }, mixed)?.kind === "stage" && nextStepOf({ ...base, card: "submitted", stepDue: urgentStep(mixed) }).key === "step-due", urgentStep(mixed));

// ---------------------------------------------------------------- the walk
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
let cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
if (!cases.some((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
}
const c = cases.find((x: { reference: string }) => x.reference === "SAMPLE-VV-FAMILY-1");
ok("setup: the configured checkpoint's family case (SAMPLE-VV-FAMILY-1) is on the copy", !!c, cases.map((x: { reference: string }) => x.reference));
if (!c) process.exit(1);
const id: string = c.id;
const prep = (await call("GET", `/runtime/cases/${id}/prepare`)).body;

const email = sql("select email from platform_staff where actor_id = 'user-O' limit 1");
const session = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) }).then((r) => r.json()).catch(() => null) as { token?: string } | null;
const token = session?.token ?? "";
ok("setup: the case officer's staff sign-in (local stand-in) gives a token", !!token);
const staff = (method: string, path: string, json?: unknown) => fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}`, accept: "application/json" }, body: json ? JSON.stringify(json) : undefined }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));

// A second run on the same copy starts clean: any open government step (an earlier run's) is cancelled with a reason.
const open = ((await staff("GET", `/runtime/cases/${id}/milestones`)).body?.milestones ?? []).filter((m: { cancelled: unknown }) => !m.cancelled);
for (const m of open) await staff("POST", `/runtime/cases/${id}/milestones/${m.id}/cancel`, { reason: "IR-6 check: an earlier run's step" });
ok("setup: the case has no open government step", ((await staff("GET", `/runtime/cases/${id}/milestones`)).body?.milestones ?? []).every((m: { cancelled: unknown }) => !!m.cancelled));
const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
const settle = async (pg: Page) => { await pg.locator("#overview").waitFor({ timeout: 60_000 }); await pg.locator("#overview [data-slot=skeleton]").first().waitFor({ state: "detached", timeout: 30_000 }).catch(() => {}); await pg.locator("#forms-h").waitFor({ timeout: 60_000 }); await pg.waitForTimeout(1200); };
const barsBottom = (pg: Page) => pg.evaluate(() => document.querySelector("[data-case-index]")!.getBoundingClientRect().bottom);
const topOf = (pg: Page, sel: string) => pg.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().top, sel);
const axe = async (pg: Page, name: string) => { const v = (await new AxeBuilder({ page: pg }).include("#overview").include("[data-case-index]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`IR-6 axe: ${name}: no WCAG 2.2 A/AA violation in the Overview and the index`, v.length === 0, v.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`)); };

// S1: the Overview first.
await p.goto(`${BASE}/cases/${id}`); await settle(p);
const title = (await p.locator("[data-case-title]").innerText()).trim();
ok("IR-6 S1 BR-1: the title reads the client and the program (\"Priya Raman family · Visitor visa\"); PL-22-K5: the case number and the firm's reference are in Details",
  title === "Priya Raman family · Visitor visa" && (await p.locator("[data-case-details-body] [data-case-number-h]").textContent() ?? "").trim() === c.case_number && (await p.locator("[data-case-details-body] [data-case-own-reference]").textContent() ?? "").trim() === "SAMPLE-VV-FAMILY-1", title);
// One evaluate per element (tsx names inner functions with a helper the page does not have).
const at = (sel: string) => p.evaluate((x) => { const e = document.querySelector(x); return e ? [...document.querySelectorAll("*")].indexOf(e) : -1; }, sel);
const order = { ov: await at("#overview"), idx: await at("[data-case-index]"), people: await at("[data-case-section=people]"), notes: await at("[data-case-notes]"), docs: await at("[data-documents-panel]") };
// UI-6 (UI-SHELL-POLISH §2.3, §8): the record tabs (the index) sit directly under the case header, before the Overview.
const hdr = await at("[data-case-header]");
ok("IR-6 S1, S5 (UI-6 order): the header, then the index, then the Overview, then People; the notes box is no longer first (it follows Documents)", hdr > 0 && hdr < order.idx && order.idx < order.ov && order.ov < order.people && order.docs < order.notes, { hdr, ...order });
ok("IR-6 S1: the Overview is in the first screen at 1440 px", (await topOf(p, "#overview")) < 900);
const fig = prep?.case_figure;
const ovState = await p.locator("#overview [data-overview-readiness]").getAttribute("data-overview-readiness"), ovText = await p.locator("#overview [data-overview-readiness]").innerText();
ok("IR-6 BR-2 pass (R1.82): the Overview shows the server's lowest state with what blocks it, never a percentage, and the counts are the filings' states from /prepare", !!fig && ovState === fig.state && !/%/.test(ovText) && (await p.locator("[data-overview-ring]").count()) === 0 && (await p.locator("#overview [data-overview-counts]").innerText()).trim() === figureCounts(prep.figures ?? []), { ovState, ovText, fig, counts: figureCounts(prep.figures ?? []) });
ok("IR-6 BR-2 fail: no percentage is worked out on the page: the case's readiness line is the server's (one data-case-figure, in the Overview)", (await p.locator("[data-case-figure]").count()) === 1 && (await p.locator("#overview [data-case-figure]").count()) === 1);
const next0 = (await p.locator("[data-overview-next]").innerText()).replace(/\s+/g, " ");
ok("IR-6 BR-3: the client still owes answers: the Next step says so, with no button (the hand-off is the card's); one \"Next\" on the page",
  (await p.locator("[data-overview-next]").getAttribute("data-overview-next")) === "client-answers" && /Client A answers on their phone/.test(next0) && (await p.locator("[data-overview-next-go]").count()) === 0 && (await p.getByText(/^Next:/).count()) === 0, next0);
ok("IR-6 BR-4 fail: no stage deadline and no government step: \"No deadline set\"", (await p.locator("[data-overview-deadline]").getAttribute("data-overview-deadline")) === "none" && /No deadline set/.test(await p.locator("[data-overview-deadline]").innerText()));
// PL-22-K5: the one people line became the people cards (one per person, name and role); the rows stay in People and filings.
ok("IR-6 BR-8 (PL-22-K5): the people cards, the principal first (\"Priya Raman · Principal applicant\"); the person rows stay in People and filings", /^Priya Raman/.test(await p.locator("[data-overview-person]").first().innerText()) && (await p.locator("[data-overview-person]").count()) === 4 && (await p.locator("[data-people-filings]").count()) === 1, await p.locator("[data-overview-people]").innerText());
ok("IR-6 BR-7 fail: without the staff sign-in the notes line (PL-22-K5: in Details) says \"Sign in to see notes\", never \"No notes yet\"", (await p.locator("[data-overview-notes]").textContent() ?? "").trim() === "Sign in to see notes");
const hooks = ["[data-case-number-h]", "[data-case-client-line]", "[data-client-card]", "[data-people-filings]", "[data-documents-panel]", "#forms-h", "#readiness-h", "[data-findings]", "[data-submission]", "#gov-steps-h", "[data-case-notes]", "#agent-view", "[data-agent-view-h]"];
const counts = await Promise.all(hooks.map((h) => p.locator(h).count()));
ok("IR-6 BR-5: every panel is still on the page with its ids and hooks (each once)", counts.every((n) => n === 1), Object.fromEntries(hooks.map((h, i) => [h, counts[i]])));
await axe(p, "1440 px");

// S2: a jump by the index.
await p.locator("[data-case-index-link=documents]").click(); await p.waitForTimeout(900);
const docsTop = await topOf(p, "#documents"), bottom = await barsBottom(p);
ok("IR-6 S2 BR-6: Documents in the index: the address gains #documents, the index marks it current, the focus is on the section, and it is never under the bars",
  new URL(p.url()).hash === "#documents" && (await p.locator("[data-case-index] [aria-current=location]").innerText()).trim() === "Documents" && (await p.evaluate(() => document.activeElement?.id)) === "documents" && docsTop >= bottom - 1 && docsTop < bottom + 60, { url: p.url(), docsTop, bottom });
ok("IR-6 S2: the index stays in view under the frame's bar after the jump (sticky)", Math.round(await topOf(p, "[data-case-index]")) === 56);
// Review round 1, I3 (break I2): every link marks its own section current after its jump (Notes was marked "Steps").
const marks: Record<string, string> = {};
for (const k of ["overview", "people", "documents", "forms", "review", "submission", "steps", "notes"]) {
  await p.locator(`[data-case-index-link=${k}]`).click(); await p.waitForTimeout(500);
  marks[k] = (await p.locator("[data-case-index] [aria-current=location]").getAttribute("data-case-index-link")) ?? "";
}
ok("IR-6 S2 BR-6 (review I3): each of the 8 links marks its own section current after its jump", Object.entries(marks).every(([k, v]) => k === v), marks);
const mark = async () => (await p.locator("[data-case-index] [aria-current=location]").getAttribute("data-case-index-link")) ?? "";
// Review round 2, I-5: a clicked mark never outlives the jump: a button that moves the page, and Back, re-read the position.
await p.locator("[data-case-index-link=overview]").click(); await p.waitForTimeout(500);
await p.locator("#overview [data-overview-how]").click(); await p.waitForTimeout(800);
const afterButton = { hash: new URL(p.url()).hash, mark: await mark() };
await p.locator("[data-case-index-link=documents]").click(); await p.waitForTimeout(500);
await p.locator("[data-case-index-link=notes]").click(); await p.waitForTimeout(500);
await p.goBack(); await p.waitForTimeout(900);
const afterBack = { hash: new URL(p.url()).hash, mark: await mark() };
ok("IR-6 S2 BR-6 (review round 2, I-5): after an index click, an Overview link (How this is worked out) and Back move the mark with the page",
  afterButton.hash === "#readiness-h" && afterButton.mark !== "overview" && afterBack.hash === "#documents" && afterBack.mark === "documents", { afterButton, afterBack });
// Review round 2, N-4: opened at #notes directly (no click), the index marks Notes.
await p.goto(`${BASE}/cases/${id}#notes`); await settle(p); await p.waitForTimeout(1500);
ok("IR-6 S3 BR-6 (review round 2, N-4): opened at #notes, the index marks Notes", (await mark()) === "notes", await mark());

// S3: a section's address on load; Back.
await p.goto(`${BASE}/cases/${id}#forms`); await settle(p); await p.waitForTimeout(1500);
const formsTop = await topOf(p, "#forms"), b2 = await barsBottom(p);
ok("IR-6 S3 BR-6: opened with #forms, the page lands on Forms once the panels above have drawn (not under the bars)", formsTop >= b2 - 1 && formsTop < b2 + 80, { formsTop, b2 });
await p.locator("[data-case-index-link=notes]").click(); await p.waitForTimeout(600);
await p.goBack(); await p.waitForTimeout(900);
ok("IR-6 S3: Back returns to the previous section's address (#forms)", new URL(p.url()).hash === "#forms", p.url());
await p.goto(`${BASE}/cases/${id}#agent-view`); await settle(p); await p.waitForTimeout(1500);
const av = await topOf(p, "#agent-view");
ok("IR-6 S3 (K13 kept): #agent-view still lands on the Agent view", av >= 0 && av < 300, av);

// S4 with BR-3 and BR-4: a government step due yesterday takes the Next step and the deadline.
// QA-IR6-TZ: "yesterday" is the firm's yesterday, counted as the API counts it (case-stages.ts deadlineDay: today =
// localDate(the case's firm's zone, now), read through platform_firm_calendar(firm key); an unset zone is TIME_ZONE's
// default). The UTC date (toISOString) is a day ahead of the firm's after 00:00 UTC in a zone behind UTC, so "due
// yesterday" became "due today" in batches run after 00:00 UTC (runs 47943734815, 47951427517).
const zone = sql(`select time_zone #>> '{}' from platform_firm_calendar((select firm_key from runtime_case where id = '${id}'))`) || TIME_ZONE.default;
const firmToday = localDate(zone, new Date());
const ymd = (d: number) => new Date(Date.parse(`${firmToday}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const rec = await staff("POST", `/runtime/cases/${id}/milestones`, { idempotencyKey: randomUUID(), milestoneKey: "biometrics", occurredOn: ymd(-10), dueOn: ymd(-1), reference: null, note: null });
ok("setup: a Biometrics instruction letter due yesterday is recorded (CS-DL3's route)", rec.status === 201 || rec.status === 200, rec);
await p.goto(`${BASE}/cases/${id}`); await settle(p);
const next1 = (await p.locator("[data-overview-next]").innerText()).replace(/\s+/g, " ");
ok("IR-6 BR-3 pass: a government step overdue is the case's next step, with its one button", (await p.locator("[data-overview-next]").getAttribute("data-overview-next")) === "step-due" && /Answer the Biometrics instruction letter: overdue\./.test(next1) && (await p.locator("[data-overview-next-go]").count()) === 1, next1);
ok("IR-6 BR-4 pass: the deadline is the step's date, \"Overdue\" in words (never colour alone), naming what it is",
  (await p.locator("[data-overview-deadline]").getAttribute("data-overview-deadline")) === "overdue" && /Overdue/.test(await p.locator("[data-overview-deadline]").innerText()) && /Biometrics instruction letter/.test(await p.locator("[data-overview-deadline]").innerText()));
await p.locator("[data-overview-next-go]").click(); await p.waitForTimeout(900);
const gov = await topOf(p, "#gov-steps-h");
ok("IR-6 S4: the Next step's button lands on its section (Government steps), below the bars", gov >= (await barsBottom(p)) - 1 && gov < 400, gov);

// S5 with BR-7: notes signed in.
const note = await staff("POST", `/runtime/cases/${id}/notes`, { text: `IR-6 check note ${randomUUID().slice(0, 6)}`, idempotencyKey: randomUUID() });
ok("setup: a note is written on the case (CS-NT1's route)", note.status === 201 || note.status === 200, note);
const signed = await b.newContext({ viewport: { width: 1440, height: 900 } });
await signed.addInitScript((t) => { localStorage.setItem("xr-actor", "user-O"); sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
const q = await signed.newPage(); q.on("pageerror", (e) => errs.push(e.message));
await q.goto(`${BASE}/cases/${id}`); await settle(q);
await q.locator("[data-overview-notes]").filter({ hasText: /note/ }).waitFor({ state: "attached", timeout: 20_000 });
const notesWords = (await q.locator("[data-overview-notes]").textContent() ?? "").trim();
ok("IR-6 BR-7 pass: signed in, the notes line (PL-22-K5: in Details) counts the notes with the latest date (\"1 note · latest …\"); it links to Notes", /^\d+ notes? · latest \d{1,2} [A-Z][a-z]{2} \d{4}$/.test(notesWords) && (await q.locator("[data-overview-notes]").getAttribute("href")) === "#notes", notesWords);

// S6: 1024 px, 375 px, keyboard.
await p.setViewportSize({ width: 1024, height: 800 }); await p.goto(`${BASE}/cases/${id}`); await settle(p);
ok("IR-6 S6: 1024 px: no sideways page scroll; the index is one row", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && (await p.evaluate(() => { const l = [...document.querySelectorAll("[data-case-index-link]")].map((a) => Math.round(a.getBoundingClientRect().top)); return new Set(l).size; })) === 1);
await axe(p, "1024 px");
// UI-6: the case header's last stop (its last action, else the Details line) is the last stop before the index.
await p.evaluate(() => { const all = [...document.querySelectorAll<HTMLElement>("[data-case-header] a[href], [data-case-header] button, [data-case-header] summary")].filter((e) => e.offsetParent !== null); all.at(-1)!.focus(); });
await p.keyboard.press("Tab");
ok("IR-6 S6 (UI-6 order): keyboard: Tab from the case header's last stop reaches the index's first link", (await p.evaluate(() => document.activeElement?.getAttribute("data-case-index-link"))) === "overview", await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); await p.waitForTimeout(800);
ok("IR-6 S6: Enter on an index link jumps (People)", new URL(p.url()).hash === "#people", p.url());
await p.setViewportSize({ width: 375, height: 800 }); await p.goto(`${BASE}/cases/${id}`); await settle(p);
// The Forms panel's "Validated in Adobe…" tag (forms.tsx, not this row's) is wider than 375 px on main already: reported as
// Pre-existing on the PR, so this checks what IR-6 draws: the Overview's cards stack inside the screen, the index scrolls.
const fits = await p.evaluate(() => { const W = window.innerWidth; const ov = document.querySelector("#overview")!.getBoundingClientRect(), nav = document.querySelector("[data-case-index]")!.getBoundingClientRect(), ul = document.querySelector("[data-case-index] ul")!;
  const cards = [...document.querySelectorAll("#overview section")].map((x) => Math.round(x.getBoundingClientRect().left)); return { ov: ov.right <= W + 1, nav: nav.right <= W + 1, scrolls: ul.scrollWidth > ul.clientWidth, stacked: new Set(cards).size === 1 }; });
ok("IR-6 S6: 375 px: the Overview's cards stack inside the screen and the index scrolls on its own row", fits.ov && fits.nav && fits.scrolls && fits.stacked, fits);
await axe(p, "375 px");
// Review round 1, I4 (break I4): 200 % zoom at 1440 px is a 720 px wide window: the title keeps a reading width.
await p.setViewportSize({ width: 720, height: 450 }); await p.goto(`${BASE}/cases/${id}`); await settle(p);
const zoom = await p.evaluate(() => ({ title: Math.round(document.querySelector("[data-case-title]")!.getBoundingClientRect().width), h1: Math.round(document.querySelector("h1")!.getBoundingClientRect().height) }));
ok("IR-6 S6 (review I4): at 200 % zoom (720 px) the title keeps its width (never a letter-by-letter column)", zoom.title >= 250 && zoom.h1 < 140, zoom);
// Break round 1, I1: a malformed address (#%) never breaks the page.
await p.goto(`${BASE}/cases/${id}#%E0%A4%A`); await settle(p); await p.waitForTimeout(800);
ok("IR-6 S3 (break I1): a malformed address (#%E0%A4%A) opens the case page as usual", (await p.locator("[data-case-section=overview]").count()) === 1 && !(await p.getByText("This page could not be shown").count()));
ok("IR-6: no page error or console error during the walk", errs.length === 0, errs.slice(0, 3));

await b.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
