// QA-876 review r1-1 (screens, 6 Dec): below 768 px the find box is hidden until the next render, so focusBox's first try
// cannot focus it and the next-frame try is the only one that can. The QA-876 guard (the late try acts only while focus has
// not moved on) must still count "focus is where it was when '/' was pressed" as not moved on, or "/" from a link or a
// button opens the bar across the header with focus left on the link (R1.102 BR-1). At 390 px:
//   N1 "/" with focus on a link: the find box is focused (normal frames);
//   N1s the same with every frame 400 ms late, as on a loaded runner;
//   N2 with late frames, "/" on the page, then focus another field before the frame: that field keeps focus (QA-876).
// N1 and N1s FAIL on d660d31807 (the guard without "where it was"); PASS with it. US$0, no model call, never :4400. From prototype/:
//   zsh studio/tools/isolated.sh screens_qa876n 4587 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa876_narrow_slash.ts 4587 xr_studio_screens_qa876n
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4587), DB = process.argv[3] ?? "xr_studio_screens_qa876n", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (!c) fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const email = sql("select email from platform_staff where actor_id = 'user-O'");
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const home = async (): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", colorScheme: "light" });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home`); await p.waitForURL(/\/home$/, { timeout: 20_000 });
  // UI-4b (#7786): at 390 Find's button is in the menu drawer; "/" still opens the header's box, so the box being there is enough.
  await p.locator("header [data-find]").waitFor({ state: "attached", timeout: 30_000 }); await p.locator("header [data-menu-button]").waitFor({ timeout: 30_000 });
  // A plain link and a plain field of the test's own, in a fixed box on <body>, so neither depends on Home's content and a
  // lazy route remounting <main> (ADOPT-04, #6866) cannot drop them (QA860-LAZY-WAIT); the "/" listener is on the document.
  await p.evaluate(`(() => { const m = document.createElement("div"); m.id = "qa876-box"; m.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647"; document.body.append(m); const a = document.createElement("a"); a.id = "qa876-link"; a.href = "#qa876"; a.textContent = "A link"; const i = document.createElement("input"); i.id = "qa876-other"; i.setAttribute("aria-label", "Other field"); m.append(a, i); })()`);
  return p;
};
const late = "(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { setTimeout(() => raf(cb), 400); return 0; }; })()";
// Plain page code as a string (tsx's __name helper does not exist in the page).
const slashFromLink = `(async () => {
  const link = document.getElementById("qa876-link"); link.focus();
  link.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
  await new Promise((res) => setTimeout(res, 900));
  const a = document.activeElement;
  return { tag: a?.tagName, find: !!a?.hasAttribute("data-find-input") };
})()`;

try {
  const p1 = await home();
  const n1 = await p1.evaluate(slashFromLink) as { tag: string; find: boolean };
  ok("QA-876 N1 (R1.102 BR-1, 390 px): \"/\" with focus on a link focuses the find box", n1.find, n1);
  await p1.context().close();

  const p2 = await home(); await p2.evaluate(late);
  const n1s = await p2.evaluate(slashFromLink) as { tag: string; find: boolean };
  ok("QA-876 N1s (R1.102 BR-1, 390 px, frames 400 ms late): \"/\" with focus on a link focuses the find box", n1s.find, n1s);
  await p2.context().close();

  const p3 = await home(); await p3.evaluate(late);
  const n2 = await p3.evaluate(`(async () => {
    document.body.focus(); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
    const other = document.getElementById("qa876-other"); other.focus();
    await new Promise((res) => setTimeout(res, 900));
    return { inField: document.activeElement === other, inBox: !!document.activeElement?.hasAttribute("data-find-input") };
  })()`) as { inField: boolean; inBox: boolean };
  ok("QA-876 N2 (390 px, frames 400 ms late): a field the person moved to before the frame keeps focus", n2.inField && !n2.inBox, n2);
  await p3.context().close();
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
