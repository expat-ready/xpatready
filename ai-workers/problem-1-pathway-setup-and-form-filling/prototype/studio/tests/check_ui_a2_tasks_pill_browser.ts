// UI-SHELL-A2 (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2.1, §11.2; P-1059, P-1078;
// design/mockups/shell.html `.item .count`): the Tasks entry's count pill in the side menu takes the shell's tokens, walked
// as the Sample firm's Owner (an `agent/task:assign` holder) with recording on, on an isolated copy (never :4400).
// Done-when, word for word as the checks below:
//   T1 "the pill matches the shell tokens at 1440": the pill's fill is --color-tint-info (UI-1a, primary-50), its text
//      --color-text-link, 12 px / 600, 20 px high, at least 22 px wide, fully round, the number centred, and its text on
//      its fill is at least 4.5:1 (WCAG 1.4.3); fail: the old filled pill (primary fill, white text) is caught by the
//      same judge;
//   T2 "and on a phone width": the same at 390, where the menu is in the phone drawer (UI-4b) and is opened first;
//   T3 the words stay: the pill's title and screen-reader text name what it counts, never a number alone (BR-12);
//   T4 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical on Home at 1440 and 390.
// The badge read answers 3 unassigned tasks in the browser (no task written). Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_a2 4452 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui_a2_tasks_pill_browser.ts 4452
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts (UI-4b: the phone drawer)
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4452);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();

async function signedIn(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  await c.addInitScript("window.__name = (f) => f");   // tsx names the helpers inside measure(): the page needs the no-op it calls
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  // The mockup's count (3 unassigned tasks): the badge read is answered in the browser, so no task is written.
  await p.route("**/api/platform/tasks/badge", (r) => r.fulfill({ json: { tasks: 3, cases: null } }));
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}

/** What T1–T3 judge: the first visible pill as drawn, and the tokens it should take, resolved in the same page. */
const measure = (p: Page) => p.evaluate(() => {
  const pill = [...document.querySelectorAll<HTMLElement>("[data-tasks-badge]")].find((e) => e.offsetParent !== null);
  if (!pill) return null;
  const rgb = (v: string, prop: "color" | "backgroundColor") => { const d = document.createElement("span"); d.style[prop] = v; document.body.append(d); const c = getComputedStyle(d)[prop]; d.remove(); return c; };
  const s = getComputedStyle(pill), r = pill.getBoundingClientRect(), n = pill.querySelector("[aria-hidden]")!.getBoundingClientRect();
  const lum = (c: string) => { const [R, G, B] = (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((x) => { const v = Number(x) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * R + 0.7152 * G + 0.0722 * B; };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, k) => k - m); return (x + 0.05) / (y + 0.05); };
  return { bg: s.backgroundColor, fg: s.color, wantBg: rgb("var(--color-tint-info)", "backgroundColor"), wantFg: rgb("var(--color-text-link)", "color"),
    size: s.fontSize, weight: s.fontWeight, h: r.height, w: r.width, radius: parseFloat(s.borderTopLeftRadius),
    centred: Math.abs((n.left + n.right) / 2 - (r.left + r.right) / 2) <= 1 && Math.abs((n.top + n.bottom) / 2 - (r.top + r.bottom) / 2) <= 1,
    contrast: Math.round(ratio(s.color, s.backgroundColor) * 100) / 100, title: pill.title, sr: pill.querySelector(".sr-only")?.textContent ?? "" };
});
type M = NonNullable<Awaited<ReturnType<typeof measure>>>;
// A missing token resolves to no fill on both sides: a transparent fill never passes (review r1 nit 2).
const pillOk = (m: M | null) => !!m && m.bg !== "rgba(0, 0, 0, 0)" && m.bg === m.wantBg && m.fg === m.wantFg && m.size === "12px" && m.weight === "600" && Math.round(m.h) === 20 && m.w >= 22
  && m.radius >= m.h / 2 && m.centred && m.contrast >= 4.5;
const wordsOk = (m: M | null) => !!m && /unassigned (task|case)/.test(m.title) && m.sr.includes(m.title);
const axeBad = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
  .violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length}`);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  for (const width of [1440, 390]) {
    const { c, p } = await signedIn(b, width);
    if (width < 768) await shell.openPhoneMenu(p);   // UI-4b: below 768 px the side menu is the drawer's content
    await p.locator("[data-tasks-badge]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    const m = await measure(p);
    ok(`UI-A2 T${width === 1440 ? 1 : 2}: at ${width} the Tasks pill takes the info tint and link blue, 12/600, 20 px high, at least 22 px wide, round, centred, at least 4.5:1`, pillOk(m), m);
    ok(`UI-A2 T3: at ${width} the pill's title and screen-reader words say what it counts`, wordsOk(m), m && { title: m.title, sr: m.sr });
    const bad = await axeBad(p);
    ok(`UI-A2 T4: Home at ${width}: axe finds 0 serious or critical`, bad.length === 0, bad);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/tasks-pill-${width}.png` });
    if (width === 1440) {
      // T1 fail: the same judge on the old filled pill (primary fill, white text), drawn in the page.
      await p.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>("[data-tasks-badge]")) { e.style.background = "var(--color-primary)"; e.style.color = "var(--color-primary-foreground)"; } });
      ok("UI-A2 T1 fail: the old filled pill (primary fill, white text) is caught", !pillOk(await measure(p)));
    }
    await c.close();
  }
} finally { await b.close(); }
process.exit(summary() ? 1 : 0);
