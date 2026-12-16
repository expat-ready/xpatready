// J-22 (map row 22, R1.22: suspend, cancel, failed-payment hold, data download on exit), written by the qa lane (7 Dec)
// because no j_22 was on main, so walks.yml can prove the row on GitHub's runners (P-339). Over PF-5 part 2 (the hold),
// PF-5s part 2 (Plan and billing, "Cancels on"), PF-5s-p3 (#5334, the hold banner), PF-11 parts 1-2b, PF-11s (#5221),
// PF-11x (#5328) and PF-11x-p2 (#5600, every firm table or a stated reason). Isolated copy only, never :4400.
// Done when (CAPABILITIES R1.22, narrowed by P-916): a failed test payment puts the firm on read-only hold with a banner;
// cancel keeps use to the period end; the Owner of a firm on hold or cancelling downloads its full data; every change
// audited.
//   W0 fails on the fake (P-606): before the hold, sample-solo shows no hold banner on Home and no Download your data.
//   W1 hold with a banner: the subscription ends unpaid (written as PF-5 part 2's webhook writes it); the Owner sees the
//      hold banner on Home and Tasks, Home loads, and a paused read answers 402 in words (read-only).
//   W2 the Owner of the held firm, by keyboard from Plan and billing's Download your data (with its deletion date),
//      requests on Export, sees Ready and downloads a zip holding the platform, front-office, client-money and case-side
//      folders (176 tables, PF-11x-p2), whose README names what is left out and why.
//   W3 the wall: the held firm's Admin sees the panel and the owner-only words, no link; the request is refused (403).
//   W4 cancel keeps use: the firm is Active again and set to cancel at its period end (the live Stripe fact
//      cancelAtPeriodEnd, given in the browser: a copy has no Stripe key); Plan and billing says "Cancels on", Home has
//      no hold banner, and Download your data shows with no deletion date; the Owner downloads again.
//   W5 audited: one platform.firm_export.requested, ready and downloaded line per download, for this firm.
//   W6: the walk ends at R1.23's first step: the Owner finds Branding in the settings hub (Settings in the side menu,
//      ADOPT-13 #6813; no address typed, as j_23 W1) and its form opens. It had looked in My account's menu, which ADOPT-13 left.
// Sample data only; US$0, live AI off, no Stripe call (stopped and counted in the browser). Run from prototype/:
//   zsh studio/tools/isolated.sh j22 4422 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j22 4422 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_22.ts j22 4422
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import PizZip from "pizzip";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { panelLine, WORDS } from "../../web/src/modules/platform/saas/export/contract.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { hubItem, openHub } from "../lib/settings-hub.ts";   // ADOPT-13 (#6813): the firm entries sit in the settings hub

const NAME = process.argv[2] ?? "j22", PORT = Number(process.argv[3] ?? 4422), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-22", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const MODULES = ["platform", "front-office", "client-money", "case-side"];

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await db.$disconnect();
const L = sql(`select id from platform_firm where key = 'sample-solo'`);
const kept = sql(`select status from platform_firm where id = '${L}'`);
const OWNER = sql(`select email from platform_staff where actor_id = 'user-S' and firm_id = '${L}'`);
const ADMIN = (() => {
  const email = `j22-admin-${run}@sample-solo.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${L}', '${email}', 'Sample admin ${run}', 'j22-admin-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${L}', '${id}', 'ADMIN', 'seed:J-22')`);
  return email;
})();
const audits = (action: string) => Number(sql(`select count(*) from audit_event where firm_id = '${L}' and action = '${action}'`));
const exportLines = () => ["requested", "ready", "downloaded"].map((a) => audits(`platform.firm_export.${a}`));

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const j = async (method: string, path: string, token: string, body?: unknown): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-solo", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  const pend = (await j("GET", "/api/platform/me/terms", b.token)).body as { pending?: { id: string }[] };
  if (pend.pending?.length) await j("POST", "/api/platform/me/terms/accept", b.token, { versionIds: pend.pending.map((p) => p.id) });
  return b.token;
}

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));
const errors: string[] = [], outside: string[] = [];
const tab = async (token: string, cancelling = false) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  ctx.on("request", (r) => { const u = new URL(r.url()); if (!["localhost", "127.0.0.1"].includes(u.hostname) && u.protocol !== "data:") outside.push(r.url()); });
  await ctx.route(/stripe\.com/, (rt) => { outside.push(rt.request().url()); return rt.abort(); });
  if (cancelling) await ctx.route("**/api/platform/billing", async (rt) => { const res = await rt.fetch(); const body = await res.json(); return rt.fulfill({ response: res, json: { ...body, cancelAtPeriodEnd: true } }); });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  return p;
};
const text = async (p: Page, sel: string) => (await p.locator(sel).count()) ? (await p.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : null;
const seen = (l: Locator, ms = 15_000) => l.first().waitFor({ timeout: ms }).then(() => true, () => false);
const focused = (t: Locator) => t.evaluate((el) => el === document.activeElement).catch(() => false);
const press = async (p: Page, t: Locator) => { await t.waitFor({ timeout: 30_000 }); for (let i = 0; i < 300 && !(await focused(t)); i++) await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
/** From Plan and billing's panel to a downloaded zip, by keyboard; returns the zip's bytes (empty on any failure, recorded by the caller). */
async function download(p: Page): Promise<Buffer> {
  try {
    await press(p, p.getByRole("link", { name: WORDS.panelTitle }));
    await p.waitForURL(/\/platform\/your-data\/export$/);
    await press(p, p.locator("[data-export-request]"));
    await p.locator('[data-export-state="READY"]').first().waitFor({ timeout: 90_000 });
    const dl = p.waitForEvent("download", { timeout: 60_000 });
    await press(p, p.locator("[data-export-row]").first().locator("[data-export-download]"));
    const bytes = readFileSync(await (await dl).path());
    await p.locator('[data-export-row] [data-export-status]:text-is("Downloaded")').first().waitFor({ timeout: 30_000 });
    return bytes;
  } catch (e) { console.log(`download: ${String(e).split("\n")[0]}`); return Buffer.alloc(0); }
}
const zipFacts = (bytes: Buffer) => {
  if (bytes.subarray(0, 2).toString() !== "PK") return { tops: [] as string[], csv: 0, readme: "" };
  const z = new PizZip(bytes), names = Object.keys(z.files).filter((n) => !z.files[n].dir);
  return { tops: [...new Set(names.map((n) => n.split("/")[0]))], csv: names.filter((n) => n.endsWith(".csv")).length, readme: z.file("README.txt")?.asText() ?? "" };
};

try {
  const tO = await signIn(OWNER), tA = await signIn(ADMIN);
  // ---------------------------------------------------------------------------------------------- W0 (P-606)
  const p0 = await tab(tO);
  await p0.goto(`${BASE}/home`); await seen(p0.locator("[data-home]"));
  const banner0 = await p0.locator("[data-hold-banner]").count();
  await p0.goto(`${BASE}/settings/billing`); await seen(p0.locator("[data-billing-summary]"), 30_000);
  ok("J-22 W0 fail (P-606): before the hold, an Active firm not set to cancel shows no hold banner on Home and no Download your data", kept === "ACTIVE" && banner0 === 0 && (await p0.locator("[data-download-your-data]").count()) === 0, { kept, banner0 });
  await p0.context().close();

  // ---------------------------------------------------------------------------------------------- W1 hold with a banner
  sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${L}' returning id`);
  sql(`insert into module_event (id, firm_id, type, subject_id, payload, occurred_at) values (gen_random_uuid(), '${L}', 'firm.payment_hold', '${L}', jsonb_build_object('firmId', '${L}'::text, 'reason', 'payment needed'), now() - interval '3 days')`);
  const p1 = await tab(tO);
  await p1.goto(`${BASE}/home`); await seen(p1.locator("[data-home]"), 30_000);
  const homeBanner = await seen(p1.locator("[data-hold-banner]")) ? await text(p1, "[data-hold-banner]") : null;
  const failed = await p1.getByText("Could not load what needs you.").count();
  await shot(p1, "w1-home-hold-1440");
  await p1.goto(`${BASE}/tasks`); await seen(p1.locator("[data-tasks-page]"), 30_000);
  const tasksBanner = await seen(p1.locator("[data-hold-banner]")) ? await text(p1, "[data-hold-banner]") : null;
  const paused = await j("GET", "/api/platform/me/needs-you", tO);
  ok("J-22 W1 (clause 1): on hold the Owner sees the hold banner on Home and Tasks, Home loads, and a paused read answers 402 PAYMENT_HOLD in words",
    !!homeBanner?.includes("on hold") && !!tasksBanner?.includes("on hold") && failed === 0 && paused.status === 402 && paused.body?.code === "PAYMENT_HOLD" && typeof paused.body?.detail === "string", { homeBanner, tasksBanner, failed, paused: paused.status });

  // ---------------------------------------------------------------------------------------------- W2 the held firm's Owner downloads
  const bill = await j("GET", "/api/platform/billing", tO);
  await p1.goto(`${BASE}/settings/billing`); const panel1 = await seen(p1.locator("[data-download-your-data]"), 30_000);
  const line1 = await text(p1, "[data-download-line]");
  ok("J-22 W2 (clause 3): on hold, Plan and billing shows Download your data with the deletion date the billing read gives",
    panel1 && !!bill.body?.hold?.deletionDate && line1 === panelLine(bill.body.hold.deletionDate), { line1, deletionDate: bill.body?.hold?.deletionDate });
  await shot(p1, "w2-billing-hold-panel-1440");
  const before = exportLines();
  const z1 = zipFacts(await download(p1));
  await shot(p1, "w2-export-downloaded-1440");
  ok("J-22 W2 (clause 3, PF-11x-p2): the held firm's Owner requests by keyboard, sees Ready and downloads a zip with the four module folders and every exported table's CSV (176)",
    MODULES.every((m) => z1.tops.includes(m)) && z1.csv >= 176, { tops: z1.tops, csv: z1.csv });
  ok("J-22 W2 (clause 3): the zip's README names each module's contents and what is not included, and never masks (personal data, keep it safe)",
    /Nothing in this download is masked/.test(z1.readme) && MODULES.every((m) => z1.readme.includes(`${m}/`)) && /not included/.test(z1.readme), { readme: z1.readme.slice(0, 120) });

  // ---------------------------------------------------------------------------------------------- W3 the wall
  const pa = await tab(tA);
  await pa.goto(`${BASE}/settings/billing`); await seen(pa.locator("[data-download-your-data]"), 30_000);
  const req = await j("POST", "/api/platform/firm-export", tA, {});
  ok("J-22 W3 (clause 3, wrong role): the held firm's Admin sees the owner-only words and no link, and the request is refused (403)",
    await text(pa, "[data-download-owner-only]") === WORDS.ownerOnly && (await pa.locator("[data-download-link]").count()) === 0 && req.status === 403, { req: req.status });
  await pa.context().close(); await p1.context().close();

  // ---------------------------------------------------------------------------------------------- W4 cancel keeps use
  sql(`update platform_firm set status = 'ACTIVE' where id = '${L}' returning id`);
  // A paid period with an end (the Sample subscription has none), as check_pf5s2_billing_browser writes it.
  sql(`update platform_subscription set status = 'ACTIVE', trial_ends_at = null, current_period_end = now() + interval '20 days' where firm_id = '${L}' returning id`);
  const p4 = await tab(tO, true);
  await p4.goto(`${BASE}/home`); await seen(p4.locator("[data-home]"), 30_000);
  const banner4 = await p4.locator("[data-hold-banner]").count();
  await p4.goto(`${BASE}/settings/billing`); const panel4 = await seen(p4.locator("[data-download-your-data]"), 30_000);
  const dates4 = await text(p4, "[data-billing-dates]"), line4 = await text(p4, "[data-download-line]");
  ok("J-22 W4 (clause 2): set to cancel, the firm stays Active with no hold banner; Plan and billing says Cancels on its period end",
    sql(`select status from platform_firm where id = '${L}'`) === "ACTIVE" && banner4 === 0 && !!dates4?.startsWith("Cancels on"), { banner4, dates4 });
  ok("J-22 W4 (clause 3, cancelling): Download your data shows with no deletion date", panel4 && line4 === panelLine(null), { line4 });
  await shot(p4, "w4-billing-cancelling-1440");
  const z4 = zipFacts(await download(p4));
  ok("J-22 W4 (clause 3, cancelling): the cancelling firm's Owner downloads its full data the same way", MODULES.every((m) => z4.tops.includes(m)) && z4.csv >= 176, { tops: z4.tops, csv: z4.csv });

  // ---------------------------------------------------------------------------------------------- W5 audited
  const after = exportLines();
  ok("J-22 W5 (clause 4): two downloads, two lines each of requested, ready and downloaded for this firm", after.every((n, i) => n === before[i] + 2), { before, after });

  // ---------------------------------------------------------------------------------------------- W6 R1.23's first step
  const hub = await openHub(p4).then(() => true, () => false);   // ADOPT-13 (#6813): Branding is in the settings hub, as j_23 W1
  const entry = hubItem(p4, "/platform/branding"), hasEntry = hub && await seen(entry, 20_000);
  if (hasEntry) await entry.first().click(); else await p4.goto(`${BASE}/platform/branding`);
  ok("J-22 W6: the walk ends at R1.23's first step: the Owner finds Branding in the settings hub (Settings in the side menu; no address typed) and its form opens", hasEntry && await seen(p4.locator("[data-branding-form]"), 20_000), { hub, hasEntry, url: p4.url() });
  ok("J-22: no page error, and no request left the app (no Stripe call)", errors.length === 0 && outside.length === 0, { errors: errors.slice(0, 3), outside });
} finally {
  sql(`update platform_firm set status = '${kept}' where id = '${L}' returning id`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
