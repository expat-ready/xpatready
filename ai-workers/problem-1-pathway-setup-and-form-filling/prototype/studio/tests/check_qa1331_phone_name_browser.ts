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
//   zsh studio/tools/isolated.sh screens_qa1331 4442 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1331_phone_name_browser.ts 4442 xr_studio_screens_qa1331
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu } = shell;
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
/** UI-3a: what a person sees of the user menu's button (the avatar, and from 1024 px the name beside it). */
const measure = (p: Page) => p.evaluate(() => {
  const b = document.querySelector<HTMLButtonElement>("header [data-user-menu-button]")!, n = b.querySelector<HTMLElement>("[data-staff-name]")!;
  const bb = b.getBoundingClientRect(), nb = n.getBoundingClientRect(), s = getComputedStyle(n.parentElement!);
  return { label: b.textContent ?? "", tip: b.title, left: Math.round(bb.left), right: Math.round(bb.right), h: Math.round(bb.height), w: Math.round(bb.width),
    nameShown: s.display !== "none" && nb.width > 0, nameWhole: n.scrollWidth <= n.clientWidth + 1, nameMid: Math.round(nb.top + nb.height / 2), mid: Math.round(bb.top + bb.height / 2),
    vw: document.documentElement.clientWidth, page: document.documentElement.scrollWidth };
});
// UI-3a (R1.80) supersedes QA-1331's layout: the name and Sign out became the user menu (avatar; the name beside it from
// 1024 px; Sign out inside the menu). The check now proves the same need, the person can see who is signed in and reach
// Sign out at every width, on the user menu.

try {
  for (const w of [360, 375, 390, 414, 600]) {
    const p = await at(w), m = await measure(p);
    ok(`QA-1331 N1 @${w}: the user menu's button names the whole person (its words and tip)`, m.label.includes(NAME) && m.tip.startsWith(NAME), m);
    ok(`QA-1331 N1 @${w}: the button is on screen and at least 44 px (a touch target)`, m.left >= 0 && m.right <= m.vw && m.h >= 44 && m.w >= 44, m);
    ok(`QA-1331 N1 @${w}: no sideways scroll`, m.page <= m.vw, { page: m.page, vw: m.vw });
    if (w === 390) {
      await signOutViaUserMenu(p, { trial: true });
      ok("QA-1331 N1 @390: the open menu offers Sign out, whole and on screen", await p.locator("[data-user-menu] [data-sign-out]").evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth && e.scrollWidth <= e.clientWidth + 1; }));
      await p.keyboard.press("Escape");
      const ax = await new AxeBuilder({ page: p }).include("header").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      ok("QA-1331 N4 @390: axe (WCAG 2.2 AA) on the header: no violation", ax.violations.length === 0, ax.violations.map((v) => `${v.id}: ${v.nodes.length}`));
    }
    await p.context().close();
  }
  {
    const p = await at(320), m = await measure(p);
    ok("QA-1331 N2 @320: the button stays on screen; no sideways scroll", m.left >= 0 && m.right <= m.vw && m.h >= 44 && m.page <= m.vw, m);
    await p.context().close();
  }
  for (const w of [640, 1024, 1440]) {
    const p = await at(w), m = await measure(p);
    if (w < 1024) ok(`QA-1331 N3 @${w}: the avatar alone (the name is in its label)`, !m.nameShown && m.label.includes(NAME), m);
    else ok(`QA-1331 N3 @${w}: the name shows whole beside the avatar, on the button's row`, m.nameShown && m.nameWhole && Math.abs(m.nameMid - m.mid) <= 12, m);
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
