// FILM-SCENE7-HANDOFF (R1.80; QA-1361): what each Film 1 scene must show, read by the recorder (capture-demo.ts) and by
// its check (tests/check_film_scene7.ts), so the two cannot drift.
//  * SCREENS: one expected screen per scene of product/design/demo-script-2026-12.md. After a scene's step, the recorder
//    looks for it; a scene whose screen is missing is FAIL with the reason (QA-1361: scene 7 filmed a staff notice, the
//    step swallowed its own wait, and the scene read PASS). A step's own waits are how it gets there; this is the proof.
//  * askedOnce: scene 7 as a signed-in staff member opens the client's questions. Signed in, the case page's client
//    hand-off is words only (QA-1302, web/src/runtime/hand-off.tsx: no staff-facing button where the client acts, and a
//    signed-in person is never switched), so the officer does what the firm does: Own links and privacy › Send… for an
//    adult on the case, then the family member opens the emailed link (/link#t=…), asks for a code, enters it, and sees
//    "Your questions": one part at a time, "Why we ask" beside a question, the part's saved state. Nothing is answered
//    (the golden copy's answers stay as they are); the link and code mails are read from the demo inbox (SI-20).
//  * readinessFrame (FILM-SCENE10-READINESS-ASSERT, R1.80; R1.82, founder P-1095 (2)): scene 10 first shows the case's
//    readiness, "Not ready" with what is blocking it and no percentage, in the window (the script's "Not ready · Blocking:
//    The representative's review"), then the Submission section. Matched as a pattern (READINESS), never as today's items,
//    so a change in the Sample data does not break the film; a frame without it, or with a percentage, fails the step with
//    a worded line (readinessMissing). Check: tests/check_film_scene10.ts.
import type { Page } from "playwright";

/** The script's scenes table: number, scene, URL (product/design/demo-script-2026-12.md, "## Scenes"; moved here from
 *  capture-demo.ts unchanged, so its check reads the same scenes). */
const cells = (l: string) => l.trimStart().startsWith("|") ? l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()) : [];
/** RECORDER-ON-STAGING line 29: `stagingOnly` when the Recorded column says "staging only" (the live connections: Google,
 *  Amazon SES, Stripe test mode); the local recorder (capture-demo.ts) leaves those out, the staging one films them. */
export type Scene = { n: number; scene: string; url: string; stagingOnly: boolean };
export function scenesOf(text: string): Scene[] {
  let header: string[] | null = null, inScenes = false; const out: Scene[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) { inScenes = line.trim() === "## Scenes"; continue; }
    const c = cells(line); if (!inScenes || !c.length) continue;
    if (!header) { header = c; continue; }
    if (/^[-:\s]*$/.test(c.join(""))) continue;
    const r = Object.fromEntries(header.map((h, i) => [h, c[i] ?? ""]));
    out.push({ n: Number(r["#"]), scene: r.Scene, url: r["URL on the golden copy"], stagingOnly: /^staging only/.test(r.Recorded ?? "") });
  }
  return out;
}

/** Review r1 I2: "visible" in Playwright means it has a size, not that the viewer sees it; a section always on the case
 *  page (#forms) must also be inside the window, or scene 6's frame would pass as scene 8's. */
const inView = async (p: Page, sel: string, ms: number) => (await shows(p, sel, ms)) && (await p.locator(sel).first().evaluate((e) => {
  const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
}).catch(() => false));
type Screen = { what: string; seen: (p: Page) => Promise<boolean> };
/** UI-9 (UI-SHELL-POLISH §11.3): the case page's tabs each have an address (/cases/:id, /cases/:id/forms …); a case scene
 *  passes on any of them. */
const CASE_PAGE = /^\/cases\/[^/]+(?:\/(?:overview|people|documents|forms|findings|submission|notes))?$/;
/** UI-9: open one of the case page's tabs by its tab (a person's click), when the page has tabs; a page without them (an
 *  older build) is left as it is, so the same capture runs on both. */
export async function caseTab(p: Page, key: string): Promise<void> {
  const t = p.locator(`[data-case-tab="${key}"]`).first();
  if (!(await t.count()) || (await t.getAttribute("aria-current")) === "page") return;
  await t.click(); await p.locator(`[data-case-tab="${key}"][aria-current=page]`).waitFor({ timeout: 15_000 }).catch(() => undefined);
}
const path = (p: Page, re: RegExp) => { try { return re.test(new URL(p.url()).pathname); } catch { return false; } };
const shows = async (p: Page, sel: string | RegExp, ms: number) => {
  const l = typeof sel === "string" ? p.locator(sel).first() : p.getByText(sel).first();
  return l.waitFor({ state: "visible", timeout: ms }).then(() => true, () => false);
};

/** The screen each scene must end on, in the script's words. `ms`: how long a screen may still be drawing. */
export const SCREENS: Record<number, (ms: number) => Screen> = {
  1: (ms) => ({ what: "the pricing page with \"Start free trial\"", seen: async (p) => path(p, /^\/pricing$/) && await shows(p, "[data-start]", ms) }),
  2: (ms) => ({ what: "Home of the signed-in firm", seen: async (p) => path(p, /^\/home$/) && await shows(p, "main h1, main h2", ms) }),
  3: (ms) => ({ what: "the prospect with its conflict check \"No conflict\"", seen: async (p) => path(p, /^\/front-office\/prospects\/[^/]+$/) && await shows(p, "[data-conflict-panel]", ms) && await shows(p, /No conflict/, ms) }),
  4: (ms) => ({ what: "the retainer, sent", seen: async (p) => path(p, /^\/front-office\/retainers\//) && (await p.locator("[data-retainer-status]").filter({ hasText: "Sent" }).first().waitFor({ timeout: ms }).then(() => true, () => false)) }),
  5: (ms) => ({ what: "the client's signing link at \"Agree to sign electronically\"", seen: async (p) => path(p, /^\/sign\//) && await shows(p, /Agree to sign electronically/, ms) }),
  6: (ms) => ({ what: "the family's case page", seen: async (p) => path(p, CASE_PAGE) && await shows(p, "[data-case-section]", ms) }),
  // "✓ Saved" shows only on a part that already has answers (questionnaire.tsx, the part's status): the golden family has
  // answered every part, so the scene's frame carries it (review r1 Nit).
  7: (ms) => ({ what: "the client's questions on their link: one part, \"Why we ask\" beside a question, its saved state", seen: async (p) =>
    path(p, /^\/link$/) && await shows(p, /^These are your own questions\./, ms) && await shows(p, "[data-why-we-ask]", ms) && await shows(p, /^Part \d+ of \d+ · /, ms) && await shows(p, /^✓ Saved$/, ms) }),
  8: (ms) => ({ what: "the case's Forms, in the window", seen: async (p) => path(p, CASE_PAGE) && await inView(p, "#forms", ms) }),
  9: (ms) => ({ what: "Submission's \"Prepared by · Reviewed by\", in the window", seen: async (p) => path(p, CASE_PAGE) && await inView(p, "[data-prepared-reviewed]", ms) }),
  10: (ms) => ({ what: "the Submission section, in the window", seen: async (p) => path(p, CASE_PAGE) && await inView(p, "[data-submission]", ms) }),
  11: (ms) => ({ what: "My account › Trust with Verify now", seen: async (p) => path(p, /^\/platform\/trust$/) && await shows(p, "[data-trust-verify]", ms) }),
  12: (ms) => ({ what: "the \"Next: AI workers\" title card", seen: async (p) => shows(p, /^Next: AI workers$/, ms) }),
  // RECORDER-ON-STAGING line 29: the live connections, staging only (before → Connect → after; the step proves the change)
  2.1: (ms) => ({ what: "\"Email confirmed\" after the sign-up email's code", seen: async (p) => path(p, /^\/sign-up\/verify$/) && await shows(p, /^Email confirmed$/, ms) }),
  2.2: (ms) => ({ what: "the booking page again, after Calendar was connected", seen: async (p) => path(p, /^\/book\/[^/]+\/[^/]+$/) && await shows(p, "[data-slot]", ms) }),
  2.3: (ms) => ({ what: "Connections with the firm's mailbox Connected", seen: async (p) => path(p, /^\/platform\/connections$/) && await shows(p, '[data-mailbox-status="CONNECTED"]', ms) }),
  3.1: (ms) => ({ what: "the lead's page", seen: async (p) => path(p, /^\/front-office\/leads\/[^/]+$/) && await shows(p, "main h1, main h2", ms) }),
  3.2: (ms) => ({ what: "\"You are booked\" with the Google Meet link", seen: async (p) => path(p, /^\/book\//) && await shows(p, '[data-public-state="booked"]', ms) && await shows(p, /meet\.google\.com\//, ms) }),
  5.1: (ms) => ({ what: "\"Payment received\" after Stripe's checkout", seen: async (p) => path(p, /^\/money\/pay\/[^/]+\/done$/) && await shows(p, /^Payment received/, ms) }),
};

/** null when scene n's screen shows; else what is missing (a scene with no expected screen is missing one, too). */
export async function missingScreen(p: Page, n: number, ms = 10_000): Promise<string | null> {
  const s = SCREENS[n]?.(ms);
  if (!s) return `scene ${n} has no expected screen in tests/demo/scene-screens.ts`;
  return (await s.seen(p).catch(() => false)) ? null : `expected screen missing: ${s.what} (at ${p.url()})`;
}

/** Scene 10's readiness (R1.82): "Not ready", then what is blocking it ("Blocking: …"), and no percentage anywhere in the
 *  row (FigureRow, web/src/runtime/readiness-figure.tsx: "Not ready Blocking: The representative's review 7 of 9 done";
 *  the case's chip "Not ready (filing)" then "Blocking: …"). Whatever items block, it matches. */
export const READINESS = /^(?![\s\S]*%)[\s\S]*\bNot ready[\s\S]*?Blocking: \S/;
/** null when a readiness row reading "Not ready" with what blocks it, and no percentage, is in the window; else what the frame lacks. */
export async function readinessMissing(p: Page, ms = 10_000): Promise<string | null> {
  await caseTab(p, "forms");   // UI-9: the readiness figure is on Forms (Ready to file)
  const fig = p.locator("[data-figure]").filter({ hasText: READINESS }).first();
  if (await fig.waitFor({ state: "visible", timeout: ms }).then(() => true, () => false)) {
    const inWindow = await fig.evaluate((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; }).catch(() => false);
    if (inWindow) return null;
  }
  const seen = (await p.locator("[data-figure]").allInnerTexts().catch(() => [] as string[])).map((t) => t.split("\n").slice(0, 3).join(" ").trim());
  return `scene 10: the case's readiness "Not ready" with what is blocking it, and no percentage, is not in the window (readiness figures on the page: ${seen.length ? seen.map((t) => `"${t}"`).join(", ") : "none"}; at ${p.url()})`;
}
/** Scene 10's step: the readiness figure in the window and checked, then the Submission section (as the script says). */
export async function readinessFrame(p: Page, hold: (ms?: number) => Promise<void>): Promise<string[]> {
  await caseTab(p, "forms");   // UI-9: the readiness figure is on Forms (Ready to file)
  const fig = p.locator("[data-figure]").filter({ hasText: READINESS }).first();
  await fig.waitFor({ timeout: 30_000 }).catch(() => undefined);   // readinessMissing words a figure that never came
  await fig.evaluate((e) => e.scrollIntoView({ block: "center" })).catch(() => undefined);
  const off = await readinessMissing(p, 5_000); if (off) throw new Error(off);
  const shown = (await fig.innerText()).split("\n").slice(0, 3).join(" ").trim(); await hold(3_500);
  await caseTab(p, "review"); if (await p.locator("#review").count()) { await p.locator("#review").scrollIntoViewIfNeeded(); await hold(2_000); }
  await caseTab(p, "submission");
  const sub = p.locator("[data-submission]"); await sub.first().waitFor({ timeout: 30_000 }); await sub.first().scrollIntoViewIfNeeded(); await hold(3_500);
  return [`readiness shown: ${shown}`];
}

/** The recorder's verdict for one scene: PASS only with no failed step, no demo chrome, no page error and its screen shown. */
export const sceneVerdict = (r: { failed: string; chrome: string[]; errors: string[]; missing: string | null }): "PASS" | "FAIL" =>
  !r.failed && !r.chrome.length && !r.errors.length && !r.missing ? "PASS" : "FAIL";

type Mail = { kind?: string; link?: string; body?: string };
/** Scene 7 (see the top). `base`: the copy's address; `family`: the family case id; `inbox`: the demo inbox by address. */
export async function askedOnce(p: Page, o: { base: string; family: string; hold: (ms?: number) => Promise<void>; inbox: (address: string) => Promise<Mail[]>; address: string }): Promise<string[]> {
  const notes: string[] = [];
  const until = async <T>(f: () => Promise<T | null>, ms: number): Promise<T | null> => { for (const end = Date.now() + ms; Date.now() < end;) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 500)); } return null; };
  if (!path(p, new RegExp(`^/cases/${o.family}$`))) await p.goto(`${o.base}/cases/${o.family}`);
  // QA-1302 kept: signed in, the client's hand-off is words only (no button that would switch this person).
  const hand = p.locator('[data-handoff="client"]').first(); await hand.waitFor({ timeout: 60_000 });
  if ((await hand.getAttribute("data-handoff-words-only")) === null || (await hand.locator("[data-handoff-button]").count())) throw new Error("the case page offers a signed-in person the client's hand-off button (QA-1302)");
  await caseTab(p, "people");   // UI-9: Own links and privacy is on the People tab
  const panel = p.locator('section[aria-labelledby="own-links"]'); await panel.waitFor({ timeout: 60_000 });
  const row = panel.locator("tr[data-person]").filter({ has: p.getByRole("button", { name: "Send…" }) }).first();
  await panel.locator("tr[data-person]").first().waitFor({ timeout: 60_000 });   // the table loads after the panel
  if (!(await row.waitFor({ timeout: 10_000 }).then(() => true, () => false))) throw new Error("Own links and privacy has no adult with Send… on this case");
  const who = (await row.locator("td").first().locator("span").first().innerText()).trim();
  await row.scrollIntoViewIfNeeded(); await o.hold(1_500);
  await row.getByRole("button", { name: "Send…" }).click();
  const d = p.getByRole("dialog", { name: `Send to ${who}` }); await d.waitFor({ timeout: 15_000 });
  await d.getByLabel(/email/).fill(o.address); await o.hold(1_000);
  await d.getByRole("button", { name: `Send to ${who}` }).click(); await d.waitFor({ state: "detached", timeout: 15_000 });
  await o.hold(1_500);
  const link = await until(async () => (await o.inbox(o.address)).find((m) => m.kind === "link" && /#t=/.test(m.link ?? ""))?.link ?? null, 20_000);
  if (!link) throw new Error(`no link mail for ${who} in the demo inbox`);
  await p.goto(`${o.base}/link${link.slice(link.indexOf("#"))}`);
  const ask = p.getByRole("button", { name: "Send me a code" }); await ask.waitFor({ timeout: 30_000 }); await o.hold(1_500); await ask.click();
  const code = await until(async () => { const m = /code is (\d{3}) ?(\d{3})/.exec((await o.inbox(o.address)).find((x) => x.kind === "code")?.body ?? ""); return m ? m[1] + m[2] : null; }, 20_000);
  if (!code) throw new Error(`no code mail for ${who} in the demo inbox`);
  await p.getByLabel(/^Code/).fill(code); await o.hold(800);
  await p.getByRole("button", { name: "Continue" }).click();
  const consent = p.getByRole("button", { name: "Continue to my questions" });
  if (await consent.waitFor({ timeout: 15_000 }).then(() => true, () => false)) { await o.hold(2_000); await consent.click(); notes.push("the family member agreed to who sees their answers"); }
  await p.getByText(/ of \d+ parts done$/).first().waitFor({ timeout: 30_000 }); await o.hold(2_000);
  // One part: the first not done, else the first (a golden family has answered: its saved state shows).
  const start = p.getByRole("button", { name: /^(Start|Continue where you left off)/ });
  if (await start.count()) await start.first().click(); else await p.locator("main ul li button").first().click();
  await p.locator("[data-why-we-ask]").first().waitFor({ timeout: 30_000 });
  await p.locator("[data-why-we-ask] summary").first().click().catch(() => undefined);   // "Why we ask" opened beside its question
  await o.hold(3_500);
  notes.unshift(`signed in: the client's hand-off read as words only (QA-1302); Own links and privacy › Send… to ${who} (a Sample address); their emailed link › code › Your questions`);
  return notes;
}
