// UI-1a (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.3, §3, §8 Done-when, §13 G1/G3/G4;
// P-1078, P-1081): the page scaffold's look, walked as the Sample firm's Owner with recording on (the film's view), on an
// isolated copy (never :4400). Done-when, word for word as the checks below:
//   S1 "title 24/600 heading font, purpose line, actions right": on every scaffold page at 1440 the h1 is 24 px / 600, line
//      32 px, -0.01 em (-0.24 px), in the heading font (--font-heading); the purpose line under it is 14 px in the muted
//      colour; the actions sit at the right edge of the page column; fail: a planted 20 px title is caught by the same judge;
//   S2 "on a phone the actions stack full width, primary first": at 390 each action is its own row, as wide as the page
//      column and at least 44 px high, the primary (filled) first; fail: an action planted 120 px wide is caught;
//   S3 "every page measures scrollWidth = 320 at 320 px": the scaffold pages and Film 1's pages (Home, Leads, Plan and
//      billing, Cases, Clients, Tasks, Profile); fail: a planted 400 px box makes the judge fail;
//   S4 "focus ring and scroll padding as §3": a keyboard-focused control in the page shows a 2 px solid outline in the
//      ring colour at a 2 px offset; the scroller's scroll-padding-top is 112 px (header 56 + 56) where no case index
//      sets its own;
//   S5 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical on the scaffold pages at 1440 and 390.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui1a 4449 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui1a_page_scaffold_browser.ts 4449
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4449);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();
const SCAFFOLD = [["Settings", "/platform/settings"], ["Team", "/platform/team"], ["Firm profile", "/platform/firm-profile"], ["Offices", "/platform/offices"]] as const;
const FILM = [["Home", "/home"], ["Leads", "/front-office/leads"], ["Plan and billing", "/settings/billing"], ["Cases", "/cases"], ["Clients", "/clients"], ["Tasks", "/tasks"], ["Profile", "/account"]] as const;

async function signedIn(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
async function open(p: Page, path: string, ready = true) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  if (ready) await p.locator("[data-page-scaffold] h1").waitFor({ timeout: 20_000 });
  else await p.locator("main h1").first().waitFor({ timeout: 20_000 });
}

/** What S1 and S2 judge, read from the page as it is drawn. */
const measure = (p: Page) => p.evaluate(() => {
  const head = document.querySelector("[data-page-scaffold]")!, h = head.querySelector("h1")!, cs = getComputedStyle(h);
  const purpose = head.querySelector("[data-page-purpose]"), pcs = purpose ? getComputedStyle(purpose) : null;
  const probe = document.createElement("span"); probe.style.fontFamily = "var(--font-heading)"; probe.style.color = "var(--color-text-muted)"; document.body.append(probe);
  const want = { family: getComputedStyle(probe).fontFamily, muted: getComputedStyle(probe).color }; probe.remove();
  const box = head.getBoundingClientRect();
  const acts = [...head.querySelectorAll("[data-page-actions] > *")].map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, right: r.right, w: r.width, h: r.height, y: r.top, filled: getComputedStyle(e).backgroundColor === getComputedStyle(document.documentElement).getPropertyValue("--color-primary") || /bg-primary/.test(e.className) }; });
  return { size: cs.fontSize, weight: cs.fontWeight, lh: cs.lineHeight, ls: cs.letterSpacing, family: cs.fontFamily, want, purpose: pcs ? { size: pcs.fontSize, color: pcs.color } : null, left: box.left, right: box.right, acts };
});
type M = Awaited<ReturnType<typeof measure>>;
const titleOk = (m: M) => m.size === "24px" && m.weight === "600" && m.lh === "32px" && m.ls === "-0.24px" && m.family === m.want.family;
const purposeOk = (m: M) => !m.purpose || (m.purpose.size === "14px" && m.purpose.color === m.want.muted);
const rightOk = (m: M) => m.acts.every((a) => Math.abs(a.right - m.right) <= 1);
const stackOk = (m: M) => m.acts.every((a, i) => Math.abs(a.w - (m.right - m.left)) <= 1 && a.h >= 44 && (i === 0 || a.y > m.acts[i - 1].y))
  && (m.acts.length < 2 || m.acts[0].filled || !m.acts.some((a) => a.filled));
const reflow = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // ---------------------------------------------------------------------------------------------- 1440: S1, S4, S5
  {
    const { c, p } = await signedIn(b, 1440);
    for (const [name, path] of SCAFFOLD) {
      await open(p, path);
      const m = await measure(p);
      ok(`UI-1a S1: ${name} at 1440: title 24 px / 600, line 32 px, -0.01 em, heading font`, titleOk(m), { size: m.size, weight: m.weight, lh: m.lh, ls: m.ls, family: m.family.slice(0, 30) });
      ok(`UI-1a S1: ${name} at 1440: the purpose line is 14 px, muted`, purposeOk(m), m.purpose);
      ok(`UI-1a S1: ${name} at 1440: actions at the right edge of the page column`, rightOk(m), { right: m.right, acts: m.acts.map((a) => a.right) });
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-1a S5: ${name} at 1440: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1a-${name.toLowerCase().replace(/ /g, "-")}-1440.png` });
    }
    // S1 fail: the same judge on a planted 20 px title.
    await open(p, "/platform/team");
    await p.addStyleTag({ content: "[data-page-scaffold] h1 { font-size: 20px !important; }" });
    ok("UI-1a S1 fail: a planted 20 px title is caught", !titleOk(await measure(p)));
    // S4: the focus ring, on the first focusable control inside the page header (UI-1b: its crumb row, Back first). A
    // side menu in the page body (Settings' own menu) draws its own ring on purpose (index.css), so it is not the subject.
    await open(p, "/platform/team");
    const ring = await p.evaluate(() => { const want = getComputedStyle(document.documentElement).getPropertyValue("--color-ring").trim(); return want; });
    let focused: { tag: string; style: string; width: string; offset: string; color: string; inMain: boolean } | null = null;
    for (let i = 0; i < 80 && !focused?.inMain; i++) {
      await p.keyboard.press("Tab");
      focused = await p.evaluate(() => { const e = document.activeElement as HTMLElement; const s = getComputedStyle(e); return { tag: `${e.tagName} ${(e.textContent || "").trim().slice(0, 20)}`, style: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset, color: s.outlineColor, inMain: !!e.closest("[data-page-scaffold]") }; });
    }
    const ringRgb = await p.evaluate((v) => { const d = document.createElement("span"); d.style.color = v; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, ring);
    const ringOk = !!focused?.inMain && focused.style === "solid" && focused.width === "2px" && focused.offset === "2px" && focused.color === ringRgb;
    ok("UI-1a S4: a keyboard-focused control in the page shows a 2 px solid ring in the ring colour at a 2 px offset", ringOk, { focused, ringRgb });
    const pad = await p.evaluate(() => [getComputedStyle(document.documentElement).scrollPaddingTop, getComputedStyle(document.querySelector("main")!).scrollPaddingTop]);
    ok("UI-1a S4: the scroller pads 112 px at the top (header 56 + 56; WCAG 2.4.11, C43)", pad.every((v) => v === "112px"), pad);
    await c.close();
  }
  // ---------------------------------------------------------------------------------------------- 390: S2, S5
  {
    const { c, p } = await signedIn(b, 390);
    for (const [name, path] of SCAFFOLD) {
      await open(p, path);
      const m = await measure(p);
      ok(`UI-1a S2: ${name} at 390: each action its own full-width row, at least 44 px, primary first`, stackOk(m), { width: m.right - m.left, acts: m.acts.map((a) => ({ w: a.w, h: a.h, filled: a.filled })) });
      ok(`UI-1a S1: ${name} at 390: title 24 px / 600 still`, titleOk(m));
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-1a S5: ${name} at 390: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui1a-${name.toLowerCase().replace(/ /g, "-")}-390.png` });
    }
    await open(p, "/platform/team");
    const withActions = await measure(p);
    ok("UI-1a S2: the walk saw at least one page with an action (Team's Invite people)", withActions.acts.length >= 1, withActions.acts.length);
    // The judge on the page as drawn, with its one action narrowed to 120 px (an inline-flex button the shell never narrows).
    ok("UI-1a S2 fail: an action 120 px wide (not the full row) is caught", !stackOk({ ...withActions, acts: withActions.acts.map((a) => ({ ...a, w: 120 })) }));
    const a0 = withActions.acts[0];
    ok("UI-1a S2 fail: a secondary action above the primary (primary not first) is caught", !stackOk({ ...withActions, acts: [{ ...a0, filled: false }, { ...a0, y: a0.y + 52, filled: true }] }));
    await c.close();
  }
  // ---------------------------------------------------------------------------------------------- 320: S3
  {
    const { c, p } = await signedIn(b, 320);
    for (const [name, path] of [...SCAFFOLD, ...FILM]) {
      await open(p, path, SCAFFOLD.some(([n]) => n === name));
      await p.waitForTimeout(300);
      const w = await reflow(p);
      ok(`UI-1a S3: ${name} at 320: no sideways scroll (scrollWidth ${w})`, w === 320, w);
    }
    await p.evaluate(() => { const d = document.createElement("div"); d.style.width = "400px"; d.style.height = "4px"; document.querySelector("main")!.append(d); });
    ok("UI-1a S3 fail: a planted 400 px box makes the page scroll sideways and is caught", (await reflow(p)) > 320);
    await c.close();
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);
