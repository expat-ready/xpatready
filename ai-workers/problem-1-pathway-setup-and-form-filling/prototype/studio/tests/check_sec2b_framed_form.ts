// SEC-2b (BACKLOG SEC-2b; ZAP rule 10020 on staging, fixed by DD-1a's per-route frame-ancestors): after DD-1a, FO-2's
// web form still loads when a page of ANOTHER origin frames it, in a real browser. The firm's "own site" is a small
// server started by this check (http://localhost:<host port>), the form's one allowed site; our app is the isolated
// copy (http://localhost:<port>). Two ways a firm puts the form on its site:
//   (1) the embed snippet (FO-4b, the supported way: our script draws the form in a shadow root on the firm's page);
//   (2) an <iframe> of the hosted form page /front-office/web-form/<token> (what "framed" means for SEC-2b).
// Each is checked under the CSP the copy sends, and the hosted page's frame-ancestors is read and named.
// Pass and fail: (1) and (2) each draw the form's name and fields; a page on a site not allowed (http://127.0.0.1:<host
// port>) does not get the embed drawn (FO-4b's refusal holds), and a staff page (/cases) is refused framing by another
// origin (frame-ancestors 'self', the point of 10020). US$0, no network but the two local servers.
//   zsh studio/tools/isolated.sh ev_sec2b 4531 start && tsx studio/tests/check_sec2b_framed_form.ts 4531 xr_studio_ev_sec2b
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, type Browser, type Frame, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { embedSnippet } from "../web/src/modules/front-office/embed/snippet.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4531), DBNAME = process.argv[3] ?? "xr_studio_ev_sec2b";
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
ok("SEC-2b setup: the Sample firm and its front office are seeded", !!A && fo.failed.length === 0, fo.failed);

let token = "";
const hostServer: Server = createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0];
  const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><main><h1>Sample firm's own site</h1>${body}</main></body></html>`;
  res.setHeader("content-type", "text/html; charset=utf-8");
  if (path === "/embed.html") return res.end(page("Contact us, embed (Sample)", embedSnippet(BASE, token)));
  if (path === "/frame.html") return res.end(page("Contact us, framed (Sample)", `<iframe id="form" title="Enquiry form" src="${BASE}/front-office/web-form/${encodeURIComponent(token)}" width="600" height="800"></iframe>`));
  if (path === "/staff.html") return res.end(page("A staff page framed (Sample)", `<iframe id="staff" title="Staff page" src="${BASE}/cases" width="600" height="400"></iframe>`));
  res.statusCode = 404; res.end("not here");
});
await new Promise<void>((r) => hostServer.listen(0, () => r()));
const HP = (hostServer.address() as AddressInfo).port;
const SITE = `http://localhost:${HP}`, OTHER = `http://127.0.0.1:${HP}`;
ok("SEC-2b setup: the firm's site is another origin than the app (another port)", SITE !== BASE && new URL(SITE).origin !== new URL(BASE).origin, { SITE, BASE });

const consent = new ConsentStore(auditEvent);
const wording = await db.$transaction((tx) => consent.publishWording(tx, { firmId: A, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: "Send me news and offers from Sample Firm by email. I can stop at any time. (Sample; Unconfirmed: no counsel)", by: "seed:SEC-2b-test" }));
token = sql(`update fo_web_form set enabled = true, allowed_sites = array['${SITE}'], consent_wording_version_id = '${wording.id}' where firm_id = '${A}' returning public_token`);
const formName = sql(`select name from fo_web_form where firm_id = '${A}'`);
ok("SEC-2b setup: the form is on, with the firm's test site as its one allowed site", !!token && !!formName);

// The headers the copy sends (DD-1a): read and named, so the PR carries them.
const cspOf = async (path: string) => { const r = await fetch(`${BASE}${path}`); return { status: r.status, csp: r.headers.get("content-security-policy") ?? "", xfo: r.headers.get("x-frame-options") }; };
const fa = (csp: string) => /(?:^|;)\s*frame-ancestors ([^;]+)/.exec(csp)?.[1]?.trim() ?? "(none)";
const hosted = await cspOf(`/front-office/web-form/${encodeURIComponent(token)}`);
const staff = await cspOf("/cases");
console.log(`hosted form page: ${hosted.status}, frame-ancestors ${fa(hosted.csp)}, X-Frame-Options ${hosted.xfo ?? "(none)"}`);
console.log(`staff page /cases: ${staff.status}, frame-ancestors ${fa(staff.csp)}, X-Frame-Options ${staff.xfo ?? "(none)"}`);
ok("SEC-2b: every page carries a CSP with frame-ancestors and no X-Frame-Options (DD-1a; what clears ZAP 10020)", !!hosted.csp && !!staff.csp && fa(hosted.csp) !== "(none)" && fa(staff.csp) !== "(none)" && !hosted.xfo && !staff.xfo, { hosted: fa(hosted.csp), staff: fa(staff.csp) });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const fresh = async (): Promise<Page> => (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

// (1) The embed snippet on the firm's site.
{
  const p = await fresh();
  await p.goto(`${SITE}/embed.html`);
  const drawn = await p.locator('[data-expatready-form][data-expatready-state="form"]').waitFor({ timeout: 15_000 }).then(() => true, (e) => { console.log(String(e)); return false; });
  ok("SEC-2b (1): the embed snippet on a page of another origin (the allowed site) draws FO-2's form", drawn && await p.locator("[data-expatready-form]").getAttribute("data-expatready-state") === "form");
  await p.context().close();
  const q = await fresh();
  await q.goto(`${OTHER}/embed.html`);
  await q.locator('[data-expatready-form]:not([data-expatready-state="loading"])[data-expatready-state]').waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("SEC-2b (1) fail: on a site not allowed the form is not drawn (the link stays), as FO-4b", await q.locator("[data-expatready-form]").getAttribute("data-expatready-state") !== "form");
  await q.context().close();
}

/** The framed document's heading and fields, or what stopped it. */
async function framed(p: Page, sel: string): Promise<{ loaded: boolean; heading: string; fields: number; url: string }> {
  const el = await p.waitForSelector(sel);
  const f: Frame | null = await el.contentFrame();
  if (!f) return { loaded: false, heading: "", fields: 0, url: "(no frame)" };
  const heading = await f.locator("h1").first().textContent({ timeout: 15_000 }).catch(() => "");
  const fields = await f.locator("form input, form textarea, form select").count().catch(() => 0);
  const url = f.url();   // a frame the browser refused shows its own error page (chrome-error://…), never ours
  return { loaded: !!heading && url.startsWith(BASE), heading: (heading ?? "").trim(), fields, url };
}

// (2) The hosted form page in an <iframe> on the firm's site.
{
  const p = await fresh(); const refused: string[] = [];
  p.on("console", (m) => { if (/frame-ancestors|Refused to frame/i.test(m.text())) refused.push(m.text()); });
  await p.goto(`${SITE}/frame.html`);
  const r = await framed(p, "#form");
  console.log(`(2) framed hosted form: ${JSON.stringify(r)}${refused.length ? `; browser: ${refused.join(" | ")}` : ""}`);
  ok("SEC-2b (2): the hosted form page, framed by a page of another origin (the allowed site), loads: the form's name and its fields", r.loaded && r.heading.includes(formName) && r.fields > 0, { ...r, refused });
  await p.context().close();
}

// Fail side: a staff page is not framable by another origin.
{
  const p = await fresh(); const refused: string[] = [];
  p.on("console", (m) => { if (/frame-ancestors|Refused to frame/i.test(m.text())) refused.push(m.text()); });
  await p.goto(`${SITE}/staff.html`);
  const r = await framed(p, "#staff");
  ok("SEC-2b fail: a staff page (/cases) framed by another origin is refused (frame-ancestors 'self')", !r.loaded, { ...r, refused });
  await p.context().close();
}

await browser.close(); hostServer.close(); await db.$disconnect();
process.exit(summary() ? 1 : 0);
