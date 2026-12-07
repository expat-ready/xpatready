// qa (capability R1.22, 5 Dec, Lead 32; P-916 narrowed clause 1: "read-only hold with banner"): a held firm's staff see
// the hold on the pages they land on, not only on Plan and billing. On an isolated copy (never :4400), the Sample firms,
// the hold written as PF-5's webhook writes it; no Stripe call, no model call (US$0). Screenshots to the qa report folder.
//   zsh studio/tools/isolated.sh qa122 4475 start --ttl 30 PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r122_hold_banner.ts qa122 4475
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const NAME = process.argv[2] ?? "qa122", PORT = Number(process.argv[3] ?? 4475), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = repoPath("product", "qa", "reports", "2026-12-05-qaR122"); mkdirSync(SHOTS, { recursive: true });
const PSQL = ["/opt/homebrew/opt/postgresql@18/bin/psql", "/usr/local/bin/psql", "/usr/bin/psql"].find((p) => existsSync(p)) ?? "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const { ok, summary } = recorder();

const firm = sql(`select id from platform_firm where key = 'sample-solo'`), owner = sql(`select email from platform_staff where actor_id = 'user-S'`);
const before = sql(`select status from platform_firm where id = '${firm}'`);
sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${firm}'`);
sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${firm}', 'firm.payment_hold', '${firm}', jsonb_build_object('firmId', '${firm}'::text, 'reason', 'payment needed'), now() - interval '5 days')`);
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  const p = await (await browser.newContext({ viewport: { width: 1024, height: 800 } })).newPage();
  await p.route(/stripe\.com/, (r) => r.abort());
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-solo"); await p.getByLabel("Work email").fill(owner); await p.getByRole("button", { name: "Sign in" }).click();
  await p.waitForTimeout(3000);
  for (const path of ["/home", "/tasks"]) {
    await p.goto(`${BASE}${path}`); await p.waitForTimeout(3000);
    const text = (await p.locator("body").innerText()).replace(/\s+/g, " ");
    await p.screenshot({ path: join(SHOTS, `hold-${path.slice(1)}.png`), fullPage: true });
    const banner = /on hold/i.test(text), toBilling = await p.locator('a[href*="/settings/billing"]').count();
    ok(`R1.22 clause 1: a held firm's Owner on ${path} sees the hold in words (a banner) and a way to Plan and billing`, banner && toBilling > 0, { banner, toBilling, text: text.slice(0, 300) });
  }
} finally {
  await browser.close();
  sql(`update platform_firm set status = '${before}' where id = '${firm}'`);
}
process.exitCode = summary() ? 1 : 0;
