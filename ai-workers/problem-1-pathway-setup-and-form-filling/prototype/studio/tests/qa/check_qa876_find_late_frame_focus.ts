// qa, 5 Dec (Lead 31): check_qa860_find_slash_tabs.ts T4 failed twice in shard (13) of #5200's merge-queue batch
// (run 47567015988, job 145822131209): "/" typed in another field stayed there, but focus ended in the find box
// ({"value":"/","inBox":true}). Cause read in find-box.tsx:43-45: focusBox focuses the box and queues one more
// requestAnimationFrame(take); when frames run late (a loaded CI runner), that late take pulls focus back into the box
// after the person (or the test) has moved to another field. This check makes frames late on purpose (400 ms), so the
// race is the same on every machine:
//   L1 "/" on Home focuses the find box (control);
//   L2 Escape, then focus another text field and type "/" before the late frame: the "/" stays in that field and,
//      after the frame has run, focus is still in that field (FAILS on main 954cd93aa: the late take steals it).
// US$0, no model call, never :4400. From prototype/:
//   zsh studio/tools/isolated.sh qa876 4476 start --ttl 20 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa876 4476 stop' EXIT && npx tsx studio/tests/qa/check_qa876_find_late_frame_focus.ts 4476 xr_studio_qa876
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import shell from "../lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection } = shell;

const PORT = Number(process.argv[2] ?? 4476), DB = process.argv[3] ?? "xr_studio_qa876", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (!c) fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

const email = sql("select email from platform_staff where actor_id = 'user-O'");
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", colorScheme: "light" });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await openAccountSection(p, "/home");
  await p.waitForURL(/\/home$/, { timeout: 20_000 }); await p.locator("[data-find-input]").waitFor({ state: "visible", timeout: 30_000 });
  // The field sits in a fixed box on <body>: a lazy route remounting <main> (ADOPT-04, #6866) cannot drop it (QA860-LAZY-WAIT).
  await p.evaluate(`(() => { const i = document.createElement("input"); i.id = "qa876-other"; i.setAttribute("aria-label", "Other field"); const m = document.createElement("div"); m.id = "qa876-box"; m.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647"; m.append(i); document.body.append(m); })()`);
  // Late frames from here on: every requestAnimationFrame callback runs 400 ms later, as on a loaded runner.
  await p.evaluate("(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => { setTimeout(() => raf(cb), 400); return 0; }; })()");

  // L1 and L2 in one page turn, so no frame of the test's own can run in between.
  // Plain page code as a string (tsx's __name helper does not exist in the page).
  const r = await p.evaluate(`(async () => {
    const box = () => !!document.activeElement?.hasAttribute("data-find-input");
    const key = (t) => t.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
    document.body.focus(); key(document.body); const l1 = box();
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    const other = document.getElementById("qa876-other"); other.focus();
    const prevented = !key(other); if (!prevented) other.value += "/";
    const before = document.activeElement === other;
    await new Promise((res) => setTimeout(res, 900));
    return { l1, prevented, value: other.value, inFieldBefore: before, inFieldAfter: document.activeElement === other, inBoxAfter: box() };
  })()`) as { l1: boolean; prevented: boolean; value: string; inFieldBefore: boolean; inFieldAfter: boolean; inBoxAfter: boolean };
  ok("QA-876 L1 (control): \"/\" on Home focuses the find box", r.l1, r);
  ok("QA-876 L2: \"/\" typed in another field stays there, and focus stays in that field after a late frame", !r.prevented && r.value === "/" && r.inFieldAfter && !r.inBoxAfter, r);
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
