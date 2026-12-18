// qa after-merge 19 Dec (Lead 21's round 9): a person's walk of the merged batch, by screens, at 1440 and 390 px.
//   #7677 (UI-2): the side menu's look: a 248 px column, the group headers 14/600 and only the current group blue,
//          a 16 px icon on every entry, the current entry 36 px at 600; no Leads pill; below 768 px no icons, no sideways scroll.
//   #7730 (UI-4a): the signed-in header read answers colour as #rrggbb (the firm's, or the brand primary #0862c5).
//   #7703 (staging stand-in signing): on a local copy the stand-in signing page stays registered (no change for local).
// Screenshots: <out>/<width>-<step>.png. Live AI off, US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa_walk9 4473 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/walk_after_merge_1219.ts 4473 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk9";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];

// Signed in as a person would on this copy: the sign-in form, the Sample firm's Owner (as the PR's own check does;
// the local picker's Representative opens /cases in the simulated shell, QA-1340, another lane's).
const OWNER = "representative@sample-firm.example.com";
async function signIn(p: Page) {
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
}
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });

for (const w of [1440, 390]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
  await signIn(p);
  for (const a of ["/home", "/platform/team", "/platform/settings", "/cases", "/account"]) {
    await p.goto(`${BASE}${a}`); await p.waitForLoadState("networkidle"); await p.waitForTimeout(400);
    if (w >= 768) {
      const menu = p.locator("[data-staff-menu]").first();
      const seen = await menu.waitFor({ timeout: 15_000 }).then(() => true, () => false);
      if (!seen) { ok(`UI-2 (${w}) ${a}: the side menu is drawn`, false, p.url()); await shot(p, w, `ui2${a.replace(/\//g, "_")}-nomenu`); continue; }
      const box = await menu.boundingBox();
      ok(`UI-2 (${w}) ${a}: the side column is 248 px`, !!box && Math.round(box.width) === 248, box);
      const heads = await p.locator("[data-staff-menu] [data-nav-group] h2, [data-staff-menu] [data-nav-group] [data-nav-group-head], [data-staff-menu] [data-nav-group-home]").evaluateAll((els) =>
        els.map((e) => { const s = getComputedStyle(e); return { t: (e.textContent ?? "").trim().slice(0, 20), fs: s.fontSize, fw: s.fontWeight, c: s.color }; }));
      ok(`UI-2 (${w}) ${a}: group headers are 14 px / 600`, heads.length > 0 && heads.every((h) => h.fs === "14px" && h.fw === "600"), heads);
      const counts = new Map<string, number>(); for (const h of heads) counts.set(h.c, (counts.get(h.c) ?? 0) + 1);
      const common = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
      ok(`UI-2 (${w}) ${a}: only one group header is in the link colour`, heads.filter((h) => h.c !== common).length === 1, heads);
      const entries = await p.locator("[data-staff-menu] a[href]").evaluateAll((els) => els.filter((e) => !e.closest("[data-nav-group-home]") && (e as HTMLElement).offsetParent !== null && !e.hasAttribute("data-nav-group-home") && !e.hasAttribute("data-demo-link")).map((e) => ({ t: (e.textContent ?? "").trim().slice(0, 24), icon: !!e.querySelector("svg"), h: Math.round(e.getBoundingClientRect().height), cur: e.getAttribute("aria-current"), fw: getComputedStyle(e).fontWeight })));
      const list = entries.filter((e) => e.t);
      ok(`UI-2 (${w}) ${a}: every entry has an icon (${list.length} entries)`, list.length > 5 && list.every((e) => e.icon), list.filter((e) => !e.icon));
      ok(`UI-2 (${w}) ${a}: entries are 36 px tall`, list.every((e) => e.h === 36), list.filter((e) => e.h !== 36).slice(0, 4));
      // The current entry is drawn at 600 (on a child page such as Team, Settings is current without aria-current).
      const cur = list.filter((e) => e.fw === "600");
      ok(`UI-2 (${w}) ${a}: one entry is drawn current at 600 (Home: none, its Work heading is)`, a === "/home" ? cur.length === 0 : cur.length === 1, cur);
      const leads = list.find((e) => /^Leads/.test(e.t));
      ok(`UI-2 (${w}) ${a}: Leads has no pill (only its words)`, !!leads && leads.t === "Leads", leads);
    } else {
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      ok(`UI-2 (${w}) ${a}: no sideways scroll`, sw <= 390, sw);
      const small = p.locator("[data-staff-menu-small]");
      const icons = (await small.count()) ? await small.first().locator("a svg").count() : 0;
      ok(`UI-2 (${w}) ${a}: the narrow menu rows carry no icons`, icons === 0, icons);
    }
    await shot(p, w, `ui2${a.replace(/\//g, "_")}`);
  }
  // #7730: the header read, with this browser's own sign-in.
  // The page's own header read (it carries the session's bearer token).
  const got = p.waitForResponse((res) => res.url().includes("/api/platform/branding/header"), { timeout: 20_000 });
  await p.goto(`${BASE}/home`, { waitUntil: "networkidle" });
  const r = await got;
  const j = (await r.json().catch(() => ({}))) as { name?: string; logo?: unknown; colour?: string };
  ok(`UI-4a (${w}): the header read answers 200 with colour #rrggbb (${j.colour})`, r.status() === 200 && /^#[0-9a-f]{6}$/i.test(j.colour ?? ""), { s: r.status(), j });
  ok(`UI-4a (${w}): the answer holds name, logo and colour only`, Object.keys(j).sort().join() === "colour,logo,name", Object.keys(j));
  ok(`UI-4a (${w}): the header shows the firm's name`, !!j.name && (await p.locator("header").first().innerText()).includes(j.name), j.name);
  const anon = await (await browser.newContext()).request.get(`${BASE}/api/platform/branding/header`);
  ok(`UI-4a (${w}): no sign-in, no header read (401)`, anon.status() === 401, anon.status());
  await ctx.close();
}
ok("no page error in any browser", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
