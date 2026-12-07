// qa R1.22 clause 3, the cancelling path (screens/R1.22/challenge.md M1; P-916: "the Owner of a firm on hold or
// cancelling downloads its full data") and what the zip leaves out (M2). No other check sets a firm to cancel and
// downloads. On an isolated copy (never :4400), sample-solo stays Active; "set to cancel" is the live Stripe fact
// cancelAtPeriodEnd, which a copy with no Stripe key cannot set by screens, so GET /api/platform/billing is answered with
// cancelAtPeriodEnd: true in the browser (as check_pf5s2_billing_browser does). Everything else is the real app:
// CX1 the Owner sees "Download your data" with no deletion date, follows it by keyboard, requests, sees Ready, downloads
// a zip; CX2 the zip holds the module folders and its README's "not in this download" lines are printed for the report;
// CX3 the Admin sees the owner-only words and no link; CX4 audit lines requested, ready, downloaded for the firm.
// Sample data only, live AI off, US$0, no Stripe call. Run from prototype/:
//   zsh studio/tools/isolated.sh qa122 4475 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa122 4475 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_r122_cancel_download.ts 4475 xr_studio_qa122
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import PizZip from "pizzip";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { panelLine, WORDS } from "../../web/src/modules/platform/saas/export/contract.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const PORT = Number(process.argv[2] ?? 4475), DBNAME = process.argv[3] ?? "xr_studio_qa122";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const OUT = process.env.QA_OUT ?? repoPath("product", "qa", "reports", "2026-12-07-qaR122"); mkdirSync(OUT, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await db.$disconnect();
const L = sql(`select id from platform_firm where key = 'sample-solo'`);
const status = sql(`select status from platform_firm where id = '${L}'`);
const OWNER = sql(`select email from platform_staff where actor_id = 'user-S' and firm_id = '${L}'`);
const ADMIN = (() => {
  const email = `qa122-admin-${run}@sample-solo.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${L}', '${email}', 'Sample admin ${run}', 'qa122-admin-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${L}', '${id}', 'ADMIN', 'seed:qa-R1.22')`);
  return email;
})();
const audits = (action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${L}' and action = '${action}'`));

async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-solo", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP local sign-in refused for ${email} (start with PLATFORM_IDENTITY=local): ${b.detail}`);
  const pend = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${b.token}` } })).json() as { pending?: { id: string }[] };
  if (pend.pending?.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${b.token}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: pend.pending.map((p) => p.id) }) });
  return b.token;
}
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [], outside: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  ctx.on("request", (r) => { const u = new URL(r.url()); if (!["localhost", "127.0.0.1"].includes(u.hostname) && u.protocol !== "data:") outside.push(r.url()); });
  await ctx.route(/stripe\.com/, (rt) => { outside.push(rt.request().url()); return rt.abort(); });
  // Set to cancel at the period end (the live Stripe fact; the copy has no Stripe key to set it).
  await ctx.route("**/api/platform/billing", async (rt) => { const res = await rt.fetch(); const body = await res.json(); return rt.fulfill({ response: res, json: { ...body, cancelAtPeriodEnd: true } }); });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  return p;
};
const text = async (p: Page, sel: string) => (await p.locator(sel).count()) ? (await p.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : null;
const focused = (t: Locator) => t.evaluate((el) => el === document.activeElement).catch(() => false);
const press = async (p: Page, t: Locator) => { await t.waitFor({ timeout: 30_000 }); for (let i = 0; i < 300 && !(await focused(t)); i++) await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); };

try {
  // CX1
  const tO = await signIn(OWNER), o = await tab(tO);
  await o.goto(`${BASE}/settings/billing`); await o.locator("[data-download-your-data]").waitFor({ timeout: 30_000 });
  const line = await text(o, "[data-download-line]");
  ok("R1.22 c3 CX1: an Active firm set to cancel shows Download your data on Plan and billing, with no deletion date", status === "ACTIVE" && line === panelLine(null) && !/deleted on/.test(line ?? ""), { status, line });
  await o.screenshot({ path: join(OUT, "cx1-cancel-panel-1440.png"), fullPage: true });
  const [rq, rd, dl] = [audits("platform.firm_export.requested"), audits("platform.firm_export.ready"), audits("platform.firm_export.downloaded")];
  await press(o, o.getByRole("link", { name: WORDS.panelTitle }));
  await o.waitForURL(/\/platform\/your-data\/export$/);
  await press(o, o.locator("[data-export-request]"));
  await o.locator('[data-export-state="READY"]').first().waitFor({ timeout: 90_000 });
  const dlE = o.waitForEvent("download", { timeout: 60_000 });
  await press(o, o.locator("[data-export-row]").first().locator("[data-export-download]"));
  const file = await dlE, bytes = readFileSync(await file.path());
  await o.locator('[data-export-row] [data-export-status]:text-is("Downloaded")').first().waitFor({ timeout: 30_000 });
  ok("R1.22 c3 CX1: the cancelling firm's Owner requests by keyboard, sees Ready, downloads a zip; the row reads Downloaded", bytes.subarray(0, 2).toString() === "PK", { name: file.suggestedFilename(), size: bytes.length });
  await o.screenshot({ path: join(OUT, "cx1-cancel-downloaded-1440.png"), fullPage: true });
  // CX2: what the zip holds and leaves out
  const zip = new PizZip(bytes), names = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
  const tops = [...new Set(names.map((n) => n.split("/")[0]))].sort();
  const readmes = names.filter((n) => /README\.txt$/i.test(n));
  const notIn = readmes.flatMap((r) => zip.file(r)!.asText().split(/\r?\n/).filter((l) => /not in this download|left out|leaves out|not included/i.test(l)).map((l) => `${r}: ${l}`));
  writeFileSync(join(OUT, "cx2-zip-listing.txt"), [`file: ${file.suggestedFilename()} (${bytes.length} bytes)`, `top level: ${tops.join(", ")}`, "", ...names, "", "README lines on what is left out:", ...notIn, "", ...readmes.flatMap((r) => [`---- ${r}`, zip.file(r)!.asText()])].join("\n"));
  console.log(`zip top level: ${tops.join(", ")}; ${names.length} files; ${notIn.length} left-out lines`);
  ok("R1.22 c3 CX2: the zip holds the platform, front-office, client-money and case-side module folders, with READMEs", ["platform", "front-office", "client-money", "case-side"].every((m) => tops.includes(m)) && readmes.length >= 1, { tops, readmes });
  // CX3
  const tA = await signIn(ADMIN), a = await tab(tA);
  await a.goto(`${BASE}/settings/billing`); await a.locator("[data-download-your-data]").waitFor({ timeout: 30_000 });
  ok("R1.22 c3 CX3: the cancelling firm's Admin sees the panel, the owner-only words and no link", await text(a, "[data-download-owner-only]") === WORDS.ownerOnly && await a.locator("[data-download-link]").count() === 0);
  await a.screenshot({ path: join(OUT, "cx3-cancel-admin-1440.png"), fullPage: true });
  // CX4
  const after = [audits("platform.firm_export.requested"), audits("platform.firm_export.ready"), audits("platform.firm_export.downloaded")];
  ok("R1.22 c4 CX4: one audit line each for requested and ready; the download is recorded", after[0] === rq + 1 && after[1] === rd + 1 && after[2] >= dl + 1, { before: [rq, rd, dl], after });
  ok("R1.22: no page error, and no request left the app (no Stripe call)", errors.length === 0 && outside.length === 0, { errors, outside });
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
