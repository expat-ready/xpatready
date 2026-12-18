// qa after-merge nightly 47493440539 (5 Dec, QA-860; R1.102 "find a person or case", PF-30s BR-1: "/" opens the top bar's
// find box from anywhere). FAILS on main e89286338: after an in-app move (Account › the Home link), "/" no longer
// focuses the find box. A "/" listener left by an earlier FindBox (its input no longer in the page) handles the key first
// and prevents its default, so the live box's own listener sees `defaultPrevented` and does nothing. A reload clears it.
// Passes when "/" focuses the box on Home after the in-app move, as it does after a reload.
//   S1 signed in on the sign-in card (/account), "/" focuses the find box (control: passes today);
//   S2 after the Home link (no reload), "/" focuses the find box (FAILS today);
//   S3 after a reload of Home, "/" focuses the find box (control: passes today).
// US$0, no model call, never :4400. From prototype/:
//   zsh studio/tools/isolated.sh qa860 4474 start --ttl 20 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa860 4474 stop' EXIT && npx tsx studio/tests/qa/check_qa860_find_slash_after_nav.ts 4474 xr_studio_qa860
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import shell from "../lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection } = shell;

const PORT = Number(process.argv[2] ?? 4474), DB = process.argv[3] ?? "xr_studio_qa860", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (!c) fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

/** Like a person: click an empty part of the page, press "/", and say where the focus is. */
const slash = async (p: Page) => {
  await p.locator("body").click({ position: { x: 700, y: 600 } }).catch(() => undefined);
  await p.keyboard.press("/"); await p.waitForTimeout(300);
  return p.evaluate(() => ({ inBox: !!document.activeElement?.hasAttribute("data-find-input"), active: document.activeElement?.tagName ?? "" }));
};

const email = sql("select email from platform_staff where actor_id = 'user-O'");
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", colorScheme: "light" })).newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.locator("[data-find]").waitFor({ timeout: 30_000 });
  const s1 = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 S1 (control): signed in on /account, \"/\" focuses the find box", s1.inBox, s1);
  await openAccountSection(p, "/home");
  await p.waitForURL(/\/home$/, { timeout: 20_000 }); await p.locator("[data-find]").waitFor({ timeout: 30_000 }); await p.waitForTimeout(1_000);
  const s2 = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 S2: after the Home link (no reload), \"/\" focuses the find box (PF-30s BR-1, \"from anywhere\")", s2.inBox, s2);
  await p.reload(); await p.locator("[data-find]").waitFor({ timeout: 30_000 }); await p.waitForTimeout(1_000);
  const s3 = await slash(p);
  ok("QA-860 S3 (control): after a reload of Home, \"/\" focuses the find box", s3.inBox, s3);
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
