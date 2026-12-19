// UI-6 (UI-SHELL-POLISH concept §2.3 "Case page", §8 UI-6 Done when; P-1078 look-OK; P-1079 gaps G1, G5, G12, G20): the case
// page header. Done when, as the checks below:
//   D1 "tabs above the fold at 1440 × 900": at the top of the page the record tabs (the index row) end inside the first
//      900 px, and they come right after the header, before the Overview.
//   D2 "the header's primary is the status's next step and the only filled button": the header's one filled button carries
//      the label and address nextStepOf gives for the case (the same rule the Next step card states), and no other filled
//      button is on screen in the first viewport; the Next step card keeps the rule's words only (no button, G20).
//   D3 "at 375 and 320 no sideways page scroll and the tab row shows it scrolls": scrollWidth = width; the row is wider than
//      the screen and fades at its right edge; after picking the last tab, the row has scrolled so it is in view (G5).
//   D4 phone header actions: below 768 px each action is a full-width row, primary first (G1).
//   D5 "More actions": offered to a holder of case create and edit, opens by keyboard, lists "New case from this case",
//      Escape closes it and gives focus back to the button.
//   D6 axe: no serious or critical WCAG 2.2 A/AA violation in the header and the tab row at 1440 and 375.
// Mutation (PR): put the button back in the Next step card → D2 fails (two filled buttons); drop the row's fade → D3 fails.
// Loads the configured checkpoint when the copy has no case (about 2 minutes). No model call (US$0).
//   zsh studio/tools/isolated.sh screens_ui6 4446 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui6_case_header_browser.ts 4446 xr_studio_screens_ui6
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_ui6 4446 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright";
import { PORT, call, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { localDate } from "../api/src/platform/calendar/working-days.ts";
import { TIME_ZONE } from "../api/src/platform/settings.ts";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 20 * 60_000, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), "x-actor": "user-A" } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
let cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
if (!cases.some((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
}
const c = cases.find((x: { reference: string }) => x.reference === "SAMPLE-VV-FAMILY-1");
ok("setup: the configured checkpoint's family case (SAMPLE-VV-FAMILY-1) is on the copy", !!c);
if (!c) process.exit(1);

// The Owner signed in as staff (the local stand-in), as on the film: "More actions" needs the staff keys (case create, edit).
const email = sql("select email from platform_staff where actor_id = 'user-O' limit 1");
const session = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) }).then((r) => r.json()).catch(() => null) as { token?: string } | null;
const token = session?.token ?? "";
ok("setup: the Owner's staff sign-in (local stand-in) gives a token", !!token);
const staff = (method: string, path: string, json?: unknown) => fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}`, accept: "application/json" }, body: json ? JSON.stringify(json) : undefined }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));
// Start clean: any open government step (an earlier run's, or IR-6's) is cancelled with a reason.
for (const m of ((await staff("GET", `/runtime/cases/${c.id}/milestones`)).body?.milestones ?? []).filter((m: { cancelled: unknown }) => !m.cancelled))
  await staff("POST", `/runtime/cases/${c.id}/milestones/${m.id}/cancel`, { reason: "UI-6 check: an earlier run's step" });
// The firm's own date (IR-6's rule): a UTC date can be a day ahead of the firm's, so "due yesterday" reads the firm's zone.
const zone = sql(`select time_zone #>> '{}' from platform_firm_calendar((select firm_key from runtime_case where id = '${c.id}'))`) || TIME_ZONE.default;
const firmToday = localDate(zone, new Date());
const ymd = (n: number) => new Date(Date.parse(`${firmToday}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const open = async (w: number, h: number, query = "") => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript((t) => { localStorage.setItem("xr-actor", "user-O"); if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); const errs: string[] = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${BASE}/cases/${c.id}${query}`);
  await p.locator("#overview").waitFor({ timeout: 60_000 });
  await p.locator("[data-overview-next]:not([data-overview-next=loading])").waitFor({ timeout: 60_000 });
  await p.locator("[data-case-tabs] [aria-current=page]").waitFor({ timeout: 60_000 }); await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  return { p, errs, close: () => ctx.close() };
};
// A filled (primary) button: the Button's default variant class, read as a whole class name (bg-primary/10 is a tint).
const filledInView = (p: Page) => p.evaluate(() => [...document.querySelectorAll<HTMLElement>("main a, main button")]
  .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && /(^|\s)bg-primary(\s|$)/.test(e.className); })
  .map((e) => ({ text: (e.textContent ?? "").trim(), primary: e.matches("[data-case-header] [data-case-primary]") })));
const axe = async (p: Page, name: string) => {
  const v = (await new AxeBuilder({ page: p }).include("[data-case-header]").include("[data-case-tabs]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
    .filter((x) => x.impact === "serious" || x.impact === "critical");
  ok(`UI-6 D6 axe: ${name}: no serious or critical WCAG 2.2 A/AA violation in the header and the tab row`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`));
};

// D2 on the page as it stands: the card's state, the rule's button for it, the header's primary, the filled buttons in view.
const d2 = async (p: Page, when: string) => {
  const step = await p.locator("[data-overview-next]").getAttribute("data-overview-next");
  const prim = p.locator("[data-case-header] [data-case-primary]");
  const primN = await prim.count();
  const primInfo = primN ? { key: await prim.getAttribute("data-case-primary"), label: (await prim.innerText()).trim(), href: await prim.getAttribute("href") } : null;
  // The rule's own button for this state (case-overview-rules.ts nextStepOf): label and address by the card's key.
  const RULE: Record<string, { label: string; href: string } | null> = {
    closed: { label: "Open Decision and closing", href: "#case-decision-h" }, "step-due": { label: "Open Government steps", href: "#gov-steps-h" },
    submitted: { label: "Open Government steps", href: "#gov-steps-h" }, "in-review": { label: "Open Review", href: "#review-h" }, "client-answers": null,
    confirm: { label: "Confirm the answers", href: "#agent-view" }, approved: { label: "Ready to file", href: "#readiness-h" }, prepare: { label: "Prepare the forms", href: "#forms-h" }, nothing: null,
  };
  const want = step ? RULE[step] : undefined;
  ok(`UI-6 D2 pass (${when}): the header's primary is the case's next step: the label and address the next-step rule gives for the card's state`, want !== undefined && (want === null ? primN === 0 : primN === 1 && primInfo?.key === step && primInfo?.label === want.label && primInfo?.href === want.href), { step, primInfo });
  const filled = await filledInView(p);
  ok(`UI-6 D2 pass (${when}): it is the only filled button on screen at 1440 (BIC-11, G12)`, want === null ? filled.length === 0 : filled.length === 1 && filled[0].primary, filled);
  ok(`UI-6 D2 pass (${when}): the Next step card keeps the rule's words only, no button of its own (G20)`, (await p.locator("[data-overview-next] a, [data-overview-next] button").count()) === 0 && (await p.locator("[data-overview-next] [data-client-card-next]").innerText()).trim().length > 0);
  const primBox = primN ? await prim.boundingBox() : null;
  ok(`UI-6 D2 fail-guard (${when}): the primary sits in the header's top band (above the fold, beside the title)`, !primN || (primBox?.y ?? 1e9) < 200, primBox);
  return step;
};

try {
  // ---------------------------------------------------------------- 1440 × 900
  const d = await open(1440, 900), p = d.p;
  // One selector list, no inner named function (tsx names those with a helper the page does not have).
  const geo = await p.evaluate(() => {
    const [idx, hdr, ov] = ["[data-case-tabs]", "[data-case-header]", "#overview"].map((s) => document.querySelector(s)?.getBoundingClientRect() ?? null);
    return { idx: idx && { top: Math.round(idx.top), bottom: Math.round(idx.bottom) }, hdrBottom: hdr && Math.round(hdr.bottom), ovTop: ov && Math.round(ov.top), h: innerHeight };
  });
  ok("UI-6 D1 pass: at 1440 × 900 the record tabs end inside the first viewport (before: y 841–886 on main)", !!geo.idx && geo.idx.bottom <= geo.h && geo.idx.top > 0, geo);
  ok("UI-6 D1 pass: the tabs come right after the header and before the Overview", !!geo.idx && geo.hdrBottom !== null && geo.ovTop !== null && geo.idx.top >= geo.hdrBottom && geo.idx.bottom <= geo.ovTop, geo);

  ok("UI-6 D1 pass: at the top of the page the current tab is Overview (before: Notes, the page's end read while its panels loaded)",
    (await p.locator("[data-case-tabs] [aria-current=page]").getAttribute("data-case-tab")) === "overview");
  ok("UI-6 setup: with no government step open, the card's state is the client's (no button by the rule)", (await d2(p, "the client answers")) === "client-answers");
  await d.close();
  // A government step due yesterday: the rule's step is "Answer … overdue" with its button (as IR-6's walk sets it).
  const rec = await staff("POST", `/runtime/cases/${c.id}/milestones`, { idempotencyKey: randomUUID(), milestoneKey: "biometrics", occurredOn: ymd(-10), dueOn: ymd(-1), reference: null, note: null });
  ok("UI-6 setup: a government step due yesterday is recorded", rec.status < 300, rec.status);
  const d2nd = await open(1440, 900), p2 = d2nd.p;
  ok("UI-6 setup: the card's state is now the overdue step", (await d2(p2, "a step overdue")) === "step-due");
  // As filmed (recording mode on): the page draws while its panel is still hidden; the mark must still be Overview at the top
  // (before the fix: Notes, read from 0 × 0 boxes and never read again).
  const rec1 = await open(1440, 900, "?recording=on");
  ok("UI-6 D1 pass (recording mode, as filmed): at the top of the page the current tab is Overview",
    (await rec1.p.locator("[data-case-tabs] [aria-current=page]").getAttribute("data-case-tab")) === "overview",
    await rec1.p.locator("[data-case-tabs] [aria-current=page]").getAttribute("data-case-tab"));
  await rec1.close();
  // D5: More actions (user-O holds case create and edit on the Sample firm).
  const more = p2.locator("[data-case-more]");
  if (await more.count()) {
    await more.focus(); await p2.keyboard.press("Enter");
    const item = p2.locator("[data-case-more-item=new-case-from]");
    const shown = await item.waitFor({ timeout: 5000 }).then(() => true, () => false);
    ok("UI-6 D5 pass: Enter on More actions opens the menu, with \"New case from this case\"", shown && (await item.innerText()).trim() === "New case from this case");
    ok("UI-6 D5 pass: More actions is secondary (not a filled button)", !/(^|\s)bg-primary(\s|$)/.test((await more.getAttribute("class")) ?? ""));
    await p2.keyboard.press("Escape"); await p2.waitForTimeout(300);
    ok("UI-6 D5 pass: Escape closes the menu and focus returns to More actions", (await item.count()) === 0 && (await p2.evaluate(() => document.activeElement?.hasAttribute("data-case-more"))) === true);
  } else ok("UI-6 D5: More actions is offered to the Owner (case create and edit)", false);
  await axe(p2, "1440 px");
  ok("UI-6: no page error at 1440", [...d.errs, ...d2nd.errs].length === 0, [...d.errs, ...d2nd.errs]);
  await d2nd.close();

  // ---------------------------------------------------------------- phones: 390, 375, 320
  for (const [w, h] of [[390, 844], [375, 812], [320, 700]]) {
    const m = await open(w, h), q = m.p;
    const r = await q.evaluate(() => {
      const row = document.querySelector<HTMLElement>("[data-case-tabs] ul")!, idx = document.querySelector("[data-case-tabs]")!.getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth, w: innerWidth, scrolls: row.scrollWidth > row.clientWidth, fade: !!document.querySelector("[data-case-tabs-more]"), idxBottom: Math.round(idx.bottom), h: innerHeight };
    });
    ok(`UI-6 D3 pass: at ${w} px no sideways page scroll (scrollWidth = width; before at 320: 342)`, r.sw <= r.w, r);
    ok(`UI-6 D3 pass: at ${w} px the tab row scrolls on its own and fades at its right edge`, r.scrolls && r.fade, r);
    // The mockup widths (390, 375; concept §13): the tabs are in the first screen. At 320 × 700 the two full-width action
    // rows (G1) put them just under it; the Done-when there is reflow only.
    if (w !== 320) ok(`UI-6 D1 (phone) pass: at ${w} px the tabs are in the first screen`, r.idxBottom <= r.h, r);
    const acts = await q.evaluate(() => {
      const [wrap, prim, more] = ["[data-case-actions]", "[data-case-header] [data-case-primary]", "[data-case-more]"].map((s) => document.querySelector(s)?.getBoundingClientRect())
        .map((b) => (b ? { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), h: Math.round(b.height) } : null));
      return { wrap, prim, more };
    });
    ok(`UI-6 D4 pass: at ${w} px each header action is a full-width row of at least 44 px, primary first`,
      !!acts.wrap && [acts.prim, acts.more].filter(Boolean).every((x) => x!.l === acts.wrap!.l && x!.r === acts.wrap!.r && x!.h >= 44) && (!acts.prim || !acts.more || acts.prim.t < acts.more.t), acts);
    if (w === 375) {
      await q.locator("[data-case-tab=notes]").click(); await q.waitForURL(/\/notes$/); await q.waitForTimeout(900);
      const seen = await q.evaluate(() => { const row = document.querySelector<HTMLElement>("[data-case-tabs] ul")!.getBoundingClientRect(), a = document.querySelector("[data-case-tab=notes]")!.getBoundingClientRect(), l = document.querySelector<HTMLElement>("[data-case-tabs-fade=left]"); return { rowL: Math.round(row.left), rowR: Math.round(row.right), aL: Math.round(a.left), aR: Math.round(a.right), left: !!l && getComputedStyle(l).opacity === "1" }; });
      ok("UI-6 D3 pass: at 375 px the picked last tab (Notes) is scrolled into the row's view, and the row now fades at its left", seen.aL >= seen.rowL - 1 && seen.aR <= seen.rowR + 1 && seen.left, seen);
      await q.evaluate(() => window.scrollTo(0, 0)); await q.waitForTimeout(300);
      await axe(q, "375 px");
    }
    ok(`UI-6: no page error at ${w}`, m.errs.length === 0, m.errs);
    await m.close();
  }
} finally { await b.close(); }
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
