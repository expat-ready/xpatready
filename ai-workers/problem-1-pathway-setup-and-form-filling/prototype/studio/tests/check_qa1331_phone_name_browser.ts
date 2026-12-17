// QA-1331 (qa capability QA-1302 retest, 16 Dec; bulk Minor lane J): at 390 px the firm staff header squeezed the
// signed-in person's name to one letter ("E") beside Sign out. Below 640 px the name now sits above Sign out, cut at
// Sign out's width with the whole name in its tip; from 640 px the header is as before (one row, name beside Sign out).
// Walked with recording on, as qa saw it (the film's header). In a real browser on an isolated copy, signed in through the local identity stand-in as the Sample firm's Owner. US$0.
//   N1 360, 375, 390, 414, 600 px: the name shows at least its first word, inside the viewport; Sign out is whole and on
//      screen; the name's tip is the whole name; the page does not scroll sideways
//   N2 320 px: the name gives way (hidden, as before), Sign out stays whole
//   N3 640, 1024, 1440 px: unchanged, the name on Sign out's row; whole at 1024 and 1440
//   N4 axe (WCAG 2.2 AA) on the header at 390 and 1440 px: no violation
// Mutation: the wrapper `contents` at every width (`grid shrink-0 justify-items-end sm:contents` -> `contents`, the name back
//   beside Sign out) -> N1 fails at 360-600 px (15 of 30 FAIL: name not above Sign out, Sign out pushed off screen, no tip).
//   zsh studio/tools/isolated.sh screens_qa1331 4442 start --ttl 30 PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1331_phone_name_browser.ts 4442 xr_studio_screens_qa1331
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4442), DBNAME = process.argv[3] ?? "xr_studio_screens_qa1331";
if (PORT === 4400) { console.log("refused: never the demo (:4400)"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM = "sample-firm", OWNER = "representative@sample-firm.example.com";
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await db.$disconnect();
const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: FIRM, email: OWNER, secondStep: true }) });
const TOKEN = ((await r.json()) as { token?: string }).token;
if (!TOKEN) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(1); }
const me = (await (await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${TOKEN}` } })).json()) as { displayName?: string };
const NAME = String(me.displayName ?? "").trim();
ok("QA-1331 setup: the Owner has a stored name of two words or more", NAME.split(/\s+/).length >= 2, NAME);

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
async function at(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), TOKEN);
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/home?recording=on`); await p.locator("header [data-staff-name]").waitFor({ state: "attached", timeout: 30_000 });
  await p.locator("header [data-staff-name]", { hasText: NAME }).waitFor({ state: "attached", timeout: 20_000 });
  return p;
}
/** What a person sees of the name and Sign out: boxes, the drawn width of the first word, the tip. */
const measure = (p: Page) => p.evaluate(() => {
  const n = document.querySelector<HTMLElement>("header [data-staff-name]")!, out = [...document.querySelectorAll<HTMLButtonElement>("header button")].find((b) => b.textContent?.trim() === "Sign out")!;
  const s = getComputedStyle(n), c = document.createElement("canvas").getContext("2d")!; c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const nb = n.getBoundingClientRect(), ob = out.getBoundingClientRect();
  return { shown: s.display !== "none" && nb.width > 0, w: Math.round(nb.width), first: Math.ceil(c.measureText((n.textContent ?? "").trim().split(/\s+/)[0]).width),
    whole: n.scrollWidth <= n.clientWidth + 1, right: Math.round(nb.right), tip: n.title, nameMid: Math.round(nb.top + nb.height / 2), nameBottom: Math.round(nb.bottom),
    out: { left: Math.round(ob.left), right: Math.round(ob.right), top: Math.round(ob.top), h: Math.round(ob.height), w: Math.round(ob.width), mid: Math.round(ob.top + ob.height / 2), sw: out.scrollWidth, cw: out.clientWidth },
    vw: document.documentElement.clientWidth, page: document.documentElement.scrollWidth };
});

try {
  for (const w of [360, 375, 390, 414, 600]) {
    const p = await at(w), m = await measure(p);
    ok(`QA-1331 N1 @${w}: the name shows at least its first word (was 6 px, "E", at 390)`, m.shown && m.w >= m.first && m.w >= 40, m);
    ok(`QA-1331 N1 @${w}: the name sits above Sign out, inside the viewport`, m.nameBottom <= m.out.top + 1 && m.right <= m.vw, m);
    ok(`QA-1331 N1 @${w}: Sign out is whole, on screen and at least 24 px tall`, m.out.sw <= m.out.cw + 1 && m.out.right <= m.vw && m.out.left >= 0 && m.out.h >= 24, m.out);
    ok(`QA-1331 N1 @${w}: the name's tip is the whole name; no sideways scroll`, m.tip === NAME && m.page <= m.vw, { tip: m.tip, page: m.page, vw: m.vw });
    if (w === 390) {
      const ax = await new AxeBuilder({ page: p }).include("header").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      ok("QA-1331 N4 @390: axe (WCAG 2.2 AA) on the header: no violation", ax.violations.length === 0, ax.violations.map((v) => `${v.id}: ${v.nodes.length}`));
    }
    await p.context().close();
  }
  {
    const p = await at(320), m = await measure(p);
    ok("QA-1331 N2 @320: the name gives way (hidden, as before); Sign out stays whole and on screen", !m.shown && m.out.sw <= m.out.cw + 1 && m.out.right <= m.vw && m.page <= m.vw, m);
    await p.context().close();
  }
  for (const w of [640, 1024, 1440]) {
    const p = await at(w), m = await measure(p);
    ok(`QA-1331 N3 @${w}: the name is on Sign out's row (unchanged from 640 px)`, m.shown && Math.abs(m.nameMid - m.out.mid) <= 4 && m.right <= m.out.left, m);
    if (w >= 1024) ok(`QA-1331 N3 @${w}: the name is whole`, m.whole, m);
    if (w === 1440) {
      const ax = await new AxeBuilder({ page: p }).include("header").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      ok("QA-1331 N4 @1440: axe (WCAG 2.2 AA) on the header: no violation", ax.violations.length === 0, ax.violations.map((v) => `${v.id}: ${v.nodes.length}`));
    }
    await p.context().close();
  }
  ok("QA-1331: no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
