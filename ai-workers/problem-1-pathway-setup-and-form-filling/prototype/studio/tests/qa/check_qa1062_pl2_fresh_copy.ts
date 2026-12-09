// qa QA-1062 (PL-2, golden demo copy), 9 Dec 2026: on a FRESH local copy (nothing loaded yet) the one command
// studio/tools/demo-golden.sh passes, yet the Demo menu's last line then reads "Last reset: not yet on this copy ·
// golden story checked": the finished story only empties the demo (and writes reset-log.jsonl) when it has content, so
// a first golden run leaves no reset time. Expected: after the golden command the line names a reset time (the
// golden run is the reset the line reports), as tests/check_pl2_golden.ts asserts for a copy that had content.
//   G1 the command passes (exit 0) on a fresh copy;
//   G2 GET /api/demo/golden then gives lastReset as a time (fails today: null);
//   G3 the Demo menu (1440 px) reads "Last reset: <time> · golden story checked", never "not yet on this copy".
// Fails on main 3eeac1f22 (G2, G3); passes when fixed. Live AI off; Sample values; US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa1062 4473 start --ttl 30 && trap 'zsh studio/tools/isolated.sh qa1062 4473 stop' EXIT && tsx studio/tests/qa/check_qa1062_pl2_fresh_copy.ts qa1062 4473
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium } from "playwright";
const launchLib = createRequire(import.meta.url)("../../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };

const [NAME, PORT] = process.argv.slice(2);
if (!NAME || !PORT) { console.error("usage: check_qa1062_pl2_fresh_copy.ts <name> <port>"); process.exit(2); }
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 400)}`); } };

const run = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), PORT], { encoding: "utf8", timeout: 20 * 60_000 });
ok("QA-1062 G1: the golden command passes on a fresh copy", run.status === 0, (run.stdout + run.stderr).slice(-300));

const last = await fetch(`${BASE}/api/demo/golden`, { headers: { "x-actor": "user-A" } }).then((r) => r.json(), () => null);
ok("QA-1062 G2: GET /api/demo/golden gives a reset time after the golden command", typeof last?.lastReset === "string" && last?.golden?.ok === true, last);

const b = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(`${BASE}/`);
  await p.getByRole("link", { name: "Content home" }).first().waitFor({ timeout: 30_000 });
  await p.waitForTimeout(800);
  await p.getByRole("button", { name: /^Demo/ }).first().click();
  const line = (await p.locator("[data-demo-last-reset]").first().innerText({ timeout: 10_000 }).catch(() => "")).trim();
  ok("QA-1062 G3: the Demo menu names a reset time and the golden check", /^Last reset: /.test(line) && !/not yet on this copy/.test(line) && /golden story checked/.test(line), line);
} finally { await b.close(); }

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
