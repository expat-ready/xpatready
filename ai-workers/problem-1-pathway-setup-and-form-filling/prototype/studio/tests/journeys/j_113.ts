// J-113 (map row 113, R1.113: platform-wide maintenance mode with a bilingual message), qa's gate A walk by screens,
// written by the qa lane when PF-113's last part (#4873) merged (4 Dec). On an isolated copy (own database and port,
// never :4400). Done when (CAPABILITIES R1.113): "Our staff switch maintenance on; every firm and client page answers
// with the EN/FR message; switching off restores service; audited".
//   W1 (clause 1): a Platform Owner turns maintenance on from our console's Maintenance page (Turn on, both messages,
//      an estimated end, a reason); the band shows; the API says on.
//   W2 (clause 2): a firm user's next page shows both messages; a firm route and a client (portal) route answer 503
//      MAINTENANCE_MODE with { en, fr } and Retry-After; health and our console stay reachable.
//   W3 (clause 3): the owner turns it off from the same page (Turn off, a reason); the firm page leaves by itself, and
//      the next capability's first step works: the firm user's Home loads signed in, the client's portal answers 200.
//   W4 (clause 4): each change is one ALLOWED line in our staff's trail with before, after and reason; a Support
//      member's attempt is refused and audited.
// Sample staff, firm user and client only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j113 4473 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j113 4473 stop' EXIT && tsx studio/tests/journeys/j_113.ts j113 4473
import { randomUUID } from "node:crypto";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { MAINTENANCE_COPY as CC, SESSION_KEY } from "../../web/src/modules/system/contract.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "j113", PORT = Number(process.argv[3] ?? 4473), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; retryAfter: string | null };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, retryAfter: r.headers.get("retry-after") };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const M = "/system/maintenance", RUN = Date.now().toString(36);
const EN = `ExpatReady is down for a planned upgrade (Sample ${RUN}).`, FR = `ExpatReady est en maintenance pour une mise à niveau (Sample ${RUN}).`;

// ------------------------------------------------------------------------------------------------ setup (Sample)
await until(async () => (await api(null, "/health").catch(() => ({ status: 0 }))).status === 200, 90_000);
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
seedStaff("owner.j113@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("support.j113@expatready.example.com", "Support (Sample)", "platform-support");
const ourToken = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string ?? stop(`our sign-in refused for ${email}`);
const tOwner = await ourToken("owner.j113@expatready.example.com"), tSup = await ourToken("support.j113@expatready.example.com");
const tFirm = (await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string ?? stop("firm sign-in refused");
const FA = sql(`select id from platform_firm where key = 'sample-firm'`) || stop("no sample-firm on the copy");
const PA = randomUUID(), clientEmail = `client.j113.${RUN}@example.test`;
sql(`set session_replication_role = replica;
  insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PA}', '${FA}', 'Client', 'J113', '${clientEmail}', 'seed:j113', now());
  insert into platform_client_account (id, firm_id, person_id, email, status) values ('${randomUUID()}', '${FA}', '${PA}', '${clientEmail}', 'ACTIVE');`);
const tClient = (await api(null, "/portal/session/local", "POST", { firmKey: "sample-firm", email: clientEmail })).body?.token as string ?? stop("client sign-in refused");
if ((await api(tOwner, M)).body?.state?.on) await api(tOwner, M, "POST", { on: false, reason: "Sample: start from off" });
const allowed = () => Number(sql(`select count(*) from plat_system_audit where route = '/api/system/maintenance' and method = 'POST' and outcome = 'ALLOWED'`));
const allowed0 = allowed();

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (key: string, token: string): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [key, token] as const);
  return c;
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const dialog = (p: Page) => p.getByRole("dialog");
const field = (p: Page, f: string) => dialog(p).locator(`[data-field="${f}"]`);
const localIn = (ms: number) => new Date(Date.now() + ms).toISOString().slice(0, 16);

try {
  // ------------------------------------------------------------------------------------------ W1 turn on by screen
  const po = await pageIn(await ctxAs(SESSION_KEY, tOwner));
  await po.goto(`${BASE}/system/maintenance`);
  await po.locator("#mm-title").waitFor({ timeout: 60_000 });
  const offNow = await po.locator("[data-mm-now]").getAttribute("data-mm-now", { timeout: 10_000 }).catch(() => "");
  ok("J-113 W1: our Platform Owner opens Maintenance from the console; it says OFF", offNow === "off", { offNow });
  await po.locator("[data-mm-main]").click();
  await field(po, "messageEn").waitFor({ timeout: 10_000 });
  await field(po, "messageEn").fill(EN); await field(po, "messageFr").fill(FR);
  await field(po, "estimatedEnd").fill(localIn(2 * 3_600_000)); await field(po, "reason").fill("Sample: planned upgrade");
  await po.locator("[data-mm-submit]").click();
  await dialog(po).waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  const bandText = await po.locator("[data-maintenance-band]").innerText({ timeout: 40_000 }).catch(() => "");
  const st = (await api(tOwner, M)).body?.state;
  ok("J-113 W1 (clause 1): Turn on with both messages, an end and a reason: the API says on with those words; the console band says it is on",
    st?.on === true && st?.messageEn === EN && st?.messageFr === FR && !!st?.estimatedEnd && bandText.includes(CC.bandOn), { on: st?.on, bandText });

  // ------------------------------------------------------------------------------------------ W2 firm and client answer EN/FR
  await new Promise((r) => setTimeout(r, 6_000));   // the guard's 5 s cache (Sample)
  const pf = await pageIn(await ctxAs("xr-staff-session", tFirm));
  await pf.goto(`${BASE}/home`);
  const shown = await pf.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const en = await pf.locator('[data-mm-message="en"]').innerText().catch(() => ""), fr = await pf.locator('[data-mm-message="fr"]').innerText().catch(() => "");
  ok("J-113 W2 (clause 2): a firm user's next page shows the maintenance page with the English and the French message", shown && en === EN && fr === FR, { shown, en, fr });
  const firmApi = await api(tFirm, "/platform/me"), portalApi = await api(tClient, "/portal/me");
  const bilingual = (a: Ans) => a.status === 503 && a.body?.code === "MAINTENANCE_MODE" && a.body?.message?.en === EN && a.body?.message?.fr === FR && !!a.retryAfter;
  ok("J-113 W2 (clause 2): a firm route and a client's portal route each answer 503 MAINTENANCE_MODE with the EN and FR message and Retry-After",
    bilingual(firmApi) && bilingual(portalApi), { firm: [firmApi.status, firmApi.body?.code, firmApi.retryAfter], portal: [portalApi.status, portalApi.body?.code, portalApi.retryAfter] });
  const health = await api(null, "/health"), consoleRead = await api(tOwner, M);
  ok("J-113 W2: health and our console stay reachable while it is on", health.status === 200 && consoleRead.status === 200, { health: health.status, console: consoleRead.status });
  await pf.screenshot({ path: `${process.env.WALK_SHOTS ?? "/tmp"}/j113-firm-maintenance.png` }).catch(() => undefined);

  // ------------------------------------------------------------------------------------------ W4 (part) a key it does not hold
  const sup = await api(tSup, M, "POST", { on: false, reason: "Sample: Support tries" });
  ok("J-113 W4 fail: a Support member (no system/maintenance-mode:toggle) is refused 403, audited, and it stays on",
    sup.status === 403 && Number(sql(`select count(*) from plat_system_audit where route = '/api/system/maintenance' and method = 'POST' and outcome = 'REFUSED'`)) >= 1 && (await api(tOwner, M)).body?.state?.on === true, { status: sup.status });

  // ------------------------------------------------------------------------------------------ W3 turn off by screen; next step
  await po.goto(`${BASE}/system/maintenance`); await po.locator("#mm-title").waitFor({ timeout: 30_000 });
  await po.locator("[data-mm-main]").click();
  await field(po, "reason").waitFor({ timeout: 10_000 });
  await field(po, "reason").fill("Sample: upgrade done");
  const offAt = Date.now();
  await po.locator("[data-mm-submit]").click();
  await dialog(po).waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  const offState = (await api(tOwner, M)).body?.state?.on;
  const bandGone = await po.locator("[data-maintenance-band]").waitFor({ state: "detached", timeout: 40_000 }).then(() => true, () => false);
  ok("J-113 W3 (clause 3): Turn off with a reason from the same page: the API says off and the band leaves", offState === false && bandGone, { offState, bandGone });
  const back = await pf.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 45_000 }).then(() => Date.now() - offAt, () => -1);
  const signedIn = await pf.locator("[data-help-button]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("J-113 W3 (clause 3): the firm user's page comes back by itself, still signed in, on Home (the next capability's first step)", back > 0 && signedIn && pf.url().endsWith("/home"), { back, signedIn, url: pf.url() });
  await new Promise((r) => setTimeout(r, 6_000));
  const firmAfter = await api(tFirm, "/platform/me"), portalAfter = await api(tClient, "/portal/me");
  ok("J-113 W3 (clause 3): service restored: the firm route and the client's portal route answer 200 again", firmAfter.status === 200 && portalAfter.status === 200, { firm: firmAfter.status, portal: portalAfter.status });

  // ------------------------------------------------------------------------------------------ W4 audited
  const lines = sql(`select json_agg(json_build_object('reason', reason, 'target', target) order by at)::text from plat_system_audit where route = '/api/system/maintenance' and outcome = 'ALLOWED' and reason in ('Sample: planned upgrade', 'Sample: upgrade done')`);
  const parsed = JSON.parse(lines || "[]") as { reason: string; target: unknown }[];
  const txt = JSON.stringify(parsed);
  ok("J-113 W4 (clause 4): each change (on, off) is one ALLOWED POST line in our staff's trail with its reason and the before and after",
    allowed() - allowed0 === 2 && parsed.length === 2 && txt.includes(EN) && /"on":\s*true/.test(txt) && /"on":\s*false/.test(txt), { added: allowed() - allowed0, lines: txt.slice(0, 400) });
  ok("J-113: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await api(tOwner, M, "POST", { on: false, reason: "Sample: end of the walk" }).catch(() => undefined);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
