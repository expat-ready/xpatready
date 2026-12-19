// qa after-merge 19 Dec, round 10 (Lead 21): a person's walk of #7763 and #7764, at 1440 and 390 px, plus one screen per
// side-menu group (the shell PRs meet on one frame).
//   #7763 (UI-A2): the Tasks count is a quiet pill: the light tint, link-blue figures (>= 4.5:1), 20 px high, >= 22 px wide,
//          never the old filled dark-blue pill; its words are its title and its screen-reader text.
//   #7764 (UI-7): Settings › Plan and billing: the title, one filled button (the Owner's Manage plan and billing) in the page
//          header (a full-width row of >= 44 px at 390), the plan, address, tax and invoices cards; no sideways scroll at 390.
//   Frame: Tasks, Clients, Employers, Settings and Profile (one per group) open with the menu and their own title, no page error.
// The copy is fresh, so nobody's task is unassigned: the count is first read as it is, then the badge read is answered with
// 3 in the browser (as #7763's own check does; no task written). Live AI off, US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa_walk10 4475 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/walk_after_merge_1219_r10.ts 4475 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk10";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
async function signIn(p: Page) {
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
}
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
const lum = (rgb: string) => { const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

for (const w of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 500 ? 900 : 844 } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
  await signIn(p);

  // #7763: the count as this fresh copy has it, then with 3 unassigned tasks.
  await p.goto(`${BASE}/home`, { waitUntil: "networkidle" });
  const real = await p.locator("[data-tasks-badge]").count();
  console.log(`note (${w}): on this fresh copy the Tasks count shows ${real ? "a pill" : "no pill (nothing unassigned)"}`);
  await p.route("**/api/platform/tasks/badge", (r) => r.fulfill({ json: { tasks: 3, cases: null } }));
  await p.goto(`${BASE}/home`, { waitUntil: "networkidle" });
  await p.locator("[data-tasks-badge]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const pill = await p.evaluate(() => {
    const e = [...document.querySelectorAll<HTMLElement>("[data-tasks-badge]")].find((x) => x.offsetParent !== null);
    if (!e) return null;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const probe = document.createElement("span"); probe.style.color = "var(--color-primary)"; document.body.append(probe); const primary = getComputedStyle(probe).color; probe.remove();
    return { bg: s.backgroundColor, fg: s.color, h: r.height, w: r.width, fs: s.fontSize, fw: s.fontWeight, title: e.title, sr: e.querySelector(".sr-only")?.textContent ?? "", num: e.querySelector("[aria-hidden]")?.textContent ?? "", primary };
  });
  ok(`UI-A2 (${w}): the Tasks count shows 3 as a pill`, !!pill && pill.num === "3", pill);
  if (pill) {
    ok(`UI-A2 (${w}): a light tint, not the old filled primary`, pill.bg !== pill.primary && lum(pill.bg) > 0.8, pill);
    ok(`UI-A2 (${w}): the figures read at >= 4.5:1 on it (${ratio(pill.fg, pill.bg).toFixed(2)}:1)`, ratio(pill.fg, pill.bg) >= 4.5, pill);
    ok(`UI-A2 (${w}): 20 px high, >= 22 px wide, 12 px / 600`, Math.round(pill.h) === 20 && pill.w >= 22 && pill.fs === "12px" && pill.fw === "600", pill);
    ok(`UI-A2 (${w}): its words, not the number alone ("${pill.title}")`, /3 unassigned task/.test(pill.title) && /3 unassigned task/.test(pill.sr), pill);
  }
  await shot(p, w, "a2-home-pill");
  await p.unroute("**/api/platform/tasks/badge");

  // #7764: Plan and billing, first as this copy has it (card payments not set up), then with a card on file
  // (the billing read answered in the browser, as #7764's own check does; no Stripe call).
  const readBill = () => p.evaluate(() => {
    const main = document.querySelector("main")!, h1 = main.querySelector("h1");
    const probe = document.createElement("span"); probe.style.color = "var(--color-primary)"; document.body.append(probe); const primary = getComputedStyle(probe).color; probe.remove();
    const filled = [...main.querySelectorAll<HTMLElement>("button, a")].filter((e) => e.offsetParent !== null && getComputedStyle(e).backgroundColor === primary)
      .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.textContent ?? "").trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top - (h1?.getBoundingClientRect().top ?? 0)) }; });
    const cards = [...main.querySelectorAll<HTMLElement>("h2")].map((h) => (h.textContent ?? "").trim());
    return { title: h1?.textContent?.trim(), filled, cards, text: main.innerText, sw: document.documentElement.scrollWidth };
  });
  const openBill = async () => { await p.goto(`${BASE}/settings/billing`, { waitUntil: "networkidle" }); await p.locator("main h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await p.waitForTimeout(600); };
  await openBill();
  let bill = await readBill();
  ok(`UI-7 (${w}) as is: titled Plan and billing`, bill.title === "Plan and billing", bill.title);
  ok(`UI-7 (${w}) as is: card payments not set up is said, and no filled button`, /Card payments are not set up/.test(bill.text) && bill.filled.length === 0, bill.filled);
  ok(`UI-7 (${w}) as is: the plan, address, tax and invoices cards (${bill.cards.join(" | ")})`, bill.cards.length >= 4 && bill.cards.some((c) => /Invoice/i.test(c)) && bill.cards.some((c) => /address/i.test(c)) && bill.cards.some((c) => /tax/i.test(c)), bill.cards);
  ok(`UI-7 (${w}) as is: no invoices: the empty state`, /No invoices yet\./.test(bill.text), "");
  ok(`UI-7 (${w}) as is: no sideways scroll`, bill.sw <= w, bill.sw);
  await shot(p, w, "ui7-billing-asis");
  await p.route("**/api/platform/billing", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...(await res.json()), cardPayments: true, cardOnFile: true } }); });
  await openBill();
  bill = await readBill();
  ok(`UI-7 (${w}) card on file: one filled button, Manage plan and billing, in the page head`, bill.filled.length === 1 && /Manage plan and billing/.test(bill.filled[0].t) && bill.filled[0].top < 140, bill.filled);
  if (w === 390) ok(`UI-7 (390) card on file: that button is a wide row of >= 44 px`, bill.filled.length === 1 && bill.filled[0].h >= 44 && bill.filled[0].w >= 300, bill.filled);
  ok(`UI-7 (${w}) card on file: the plan card says Payment card On file`, /Payment card/.test(bill.text) && /On file/.test(bill.text), bill.text.slice(0, 300));
  ok(`UI-7 (${w}) card on file: no sideways scroll`, bill.sw <= w, bill.sw);
  await shot(p, w, "ui7-billing-card");
  await p.unroute("**/api/platform/billing");

  // The frame: one screen per side-menu group.
  for (const [group, a] of [["Work", "/tasks"], ["Clients and cases", "/clients"], ["Corporate", "/corporate/employers"], ["Firm", "/platform/settings"], ["My account", "/account"]] as const) {
    await p.goto(`${BASE}${a}`, { waitUntil: "networkidle" });
    const h1 = await p.locator("main h1").first().waitFor({ timeout: 20_000 }).then(() => p.locator("main h1").first().innerText(), () => "");
    const menu = w >= 768 ? await p.locator("[data-staff-menu]").first().isVisible() : await p.locator("[data-staff-menu-small]").first().isVisible();
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(`Frame (${w}) ${group} › ${a}: the menu and a title ("${h1}")${w === 390 ? ", no sideways scroll" : ""}`, menu && h1.length > 0 && (w > 500 || sw <= 390), { menu, h1, sw });
    await shot(p, w, `frame${a.replace(/\//g, "_")}`);
  }
  await ctx.close();
}
ok("no page error in any browser", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
