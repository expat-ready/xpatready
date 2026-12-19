// IR-3 (investor-ready audit 7 Dec, section 5; Lead 44): the staff header shows the firm's name and logo and the person's
// name, never the firm key or an email's prefix; a name that is only one of those reads as the person's role ("Owner").
// In a real browser on an isolated copy, over the real doors (local identity stand-in, demo inbox; no fake API). US$0.
//   H1 a new firm (signed up through the pages, still setting up): the header shows the firm's name as typed at sign-up,
//      not its key; the Owner, stored as their email's prefix, reads "Owner"; nowhere in the header the key or the prefix.
//   H2 sample-firm: the header shows "Sample Firm"'s stored name, not "sample-firm", and the Owner's stored name.
//   H3 a logo set for the firm shows beside its name in the header; without one, no image.
//   H4 the pure rules (header-identity.ts): a name equal to the email prefix, an email, or the key → the role; else the name.
//   H5 the header read is any staff member's (a Case Officer too), and answers only their own firm.
// Mutation: personWords' email-prefix rule removed -> H1 "Owner" fails; firmWords bypassed (title = firmKey) -> H1/H2 fail.
//   zsh studio/tools/isolated.sh screens_ir3 4597 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir3_header_browser.ts 4597 xr_studio_screens_ir3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { firmWords, personWords } from "../web/src/modules/platform/header-identity.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const PORT = Number(process.argv[2] ?? 4597), DBNAME = process.argv[3] ?? "xr_studio_screens_ir3";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-3", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const PASS_WORDS = "Correct-horse-ir3-9!";   // Sample sign-up password
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json()) as { messages?: { subject: string; body: string }[] }).messages ?? [];
async function mailOf(address: string, subject: string) {
  for (let i = 0; i < 75; i++) { const m = (await inbox(address)).filter((x) => x.subject === subject); if (m.length) return m[0]; await wait(200); }
  throw new Error(`STOP  no "${subject}" in the inbox of ${address}`);
}
async function token(firmKey: string, email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
}
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const errors: string[] = [];
async function newPage(width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`) });
async function signInOnCard(p: Page, firmKey: string, email: string) {
  await p.goto(`${BASE}/account`); await p.locator("[data-sign-in-card]").waitFor({ timeout: 30_000 });
  await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-staff-name]").waitFor({ timeout: 30_000 });
}
/** The header once the firm's own read has answered ("Your firm" is the words until it does). */
async function headerOf(p: Page, expect: string) {
  await p.locator("header [data-area-name]", { hasText: expect }).waitFor({ timeout: 20_000 }).catch(() => undefined);
  return { firm: (await p.locator("header [data-area-name]").innerText()).trim(), person: (await p.locator("header [data-staff-name]").innerText()).trim(), text: await p.locator("header").innerText(), logos: await p.locator("header [data-firm-logo]").count() };
}

try {
  // ------------------------------------------------------------------------------------------------ H4: the pure rules
  const base = { firmKey: "acme-1a2b3c4d", roles: ["OWNER"] };
  ok("IR-3 H4 fail: a name that is the email's prefix reads 'Owner'", personWords({ ...base, displayName: "jo.smith", email: "jo.smith@acme.example" }) === "Owner");
  ok("IR-3 H4 fail: a name that is an email, the firm key or blank reads 'Owner'", ["jo@acme.example", "acme-1a2b3c4d", "  "].every((n) => personWords({ ...base, displayName: n, email: "jo@acme.example" }) === "Owner"));
  ok("IR-3 H4 fail: a Case Officer stored as their prefix reads their role, never another's", personWords({ firmKey: "k", roles: ["CASE_OFFICER"], displayName: "pat", email: "pat@x.example" }) === "Case Officer");
  ok("IR-3 H4 pass: a typed name is shown as stored", personWords({ ...base, displayName: "Jo Smith", email: "jo.smith@acme.example" }) === "Jo Smith");
  ok("IR-3 H4: the firm's name, never its key; 'Your firm' until it is known", firmWords("Acme Immigration", "acme-1a2b3c4d") === "Acme Immigration" && firmWords("acme-1a2b3c4d", "acme-1a2b3c4d") === "Your firm" && firmWords(null, "acme-1a2b3c4d") === "Your firm");

  // ------------------------------------------------------------------------------------------- H1: a new firm, signed up
  const email = `ir3.owner.${run}@example.com`, firmName = `Maple Pathways ${run}`, prefix = email.split("@")[0];
  const s = await newPage();
  await s.goto(`${BASE}/sign-up`); await s.locator("[data-signup-agree]").waitFor({ timeout: 30_000 });
  await s.getByLabel("Work email").fill(email); await s.getByLabel("Password").fill(PASS_WORDS); await s.getByLabel("Firm name").fill(firmName);
  await s.locator("[data-signup-agree]").check(); await s.locator("[data-signup-submit]").click();
  const m = (await mailOf(email, "Your Expat Ready verification code")).body.match(/\/sign-up\/verify#token=[A-Za-z0-9_-]{43}&code=\d{6}/);
  if (!m) throw new Error("STOP  no verification link in the email");
  await s.goto(`${BASE}${m[0]}`); await s.locator("[data-signup-confirm]").click(); await s.locator('[data-signup-verify="done"]').waitFor({ timeout: 30_000 });
  const newKey = (await s.locator("[data-signup-firm-key]").innerText()).trim();
  const stored = sql(`select s.display_name || '|' || f.status from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = '${newKey}'`);
  ok("IR-3 H1 setup: the new firm exists, its Owner stored as the email's prefix (the case this row fixes)", !!newKey && stored.startsWith(`${prefix}|`), stored);
  const n = await newPage();
  await signInOnCard(n, newKey, email);
  const h1 = await headerOf(n, firmName);
  ok("IR-3 H1 pass: a new firm's header shows the firm's name as typed at sign-up", h1.firm === firmName, h1);
  ok("IR-3 H1 fail: the new firm's header never shows the firm key", !h1.text.includes(newKey) && !(await n.locator("header [aria-label], header [title]").evaluateAll((els, k) => els.some((e) => `${e.getAttribute("aria-label")} ${e.getAttribute("title")}`.includes(k)), newKey)), h1.text);
  ok("IR-3 H1 fail: the Owner stored as an email prefix reads 'Owner'; the prefix is nowhere in the header", h1.person === "Owner" && !h1.text.includes(prefix), h1);
  ok("IR-3 H3 fail: a firm with no logo shows no logo image", h1.logos === 0);
  await shot(n, "h1-new-firm-header-1440");

  // ------------------------------------------------------------------------------------------------ H2: sample-firm
  const [sName] = sql("select operating_name from platform_firm where key = 'sample-firm'").split("\n");
  const [rEmail, rName] = sql("select email || '|' || display_name from platform_staff where actor_id = 'user-R'").split("|");
  const o = await newPage();
  await signInOnCard(o, "sample-firm", rEmail);
  const h2 = await headerOf(o, sName);
  ok("IR-3 H2 pass: sample-firm's header shows the firm's stored name, not its key", h2.firm === sName && sName !== "sample-firm" && !h2.text.includes("sample-firm"), h2);
  ok("IR-3 H2 pass: sample-firm's Owner shows their stored name", h2.person === rName && !!rName, h2);
  await shot(o, "h2-sample-firm-header-1440");

  // ----------------------------------------------------------------------------------------------- H3: the firm's logo
  const tok = await token("sample-firm", rEmail);
  const png = readFileSync(join(STUDIO, "tests", "fixtures", "file-types", "sample.png"));   // PF-13's own sample
  const form = new FormData(); form.append("file", new Blob([png], { type: "image/png" }), "logo.png");
  const up = await fetch(`${BASE}/api/platform/branding/logo`, { method: "PUT", headers: { authorization: `Bearer ${tok}` }, body: form });
  ok("IR-3 H3 setup: the Owner sets a logo (PF-13's own door)", up.ok, up.status);
  const l = await newPage();
  await signInOnCard(l, "sample-firm", rEmail);
  await l.locator("header [data-firm-logo]").waitFor({ timeout: 20_000 }).catch(() => undefined);
  const logo = l.locator("header [data-firm-logo]");
  ok("IR-3 H3 pass: the firm's logo shows in the header beside its name", (await logo.count()) === 1 && (await logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)), await logo.count());
  await shot(l, "h3-logo-header-1440");
  await fetch(`${BASE}/api/platform/branding/logo`, { method: "DELETE", headers: { authorization: `Bearer ${tok}` } });
  // Review r1 I1: a firm still setting up: the image door refuses it, so the header asks for no logo (no 404, no console error).
  const newTok = await token(newKey, email);
  const f2 = new FormData(); f2.append("file", new Blob([png], { type: "image/png" }), "logo.png");
  const up2 = await fetch(`${BASE}/api/platform/branding/logo`, { method: "PUT", headers: { authorization: `Bearer ${newTok}` }, body: f2 });
  const nl = await newPage(), bad: string[] = [];
  nl.on("console", (c) => { if (c.type() === "error") bad.push(c.text()); });
  nl.on("response", (r) => { if (r.url().includes("/branding/logo") && r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await signInOnCard(nl, newKey, email); await headerOf(nl, firmName); await nl.waitForTimeout(1000);
  ok("IR-3 H3 fail (review r1 I1): a firm still setting up, with a logo stored, shows its name, no logo image and asks for none (no 404, no console error)", up2.ok && sql(`select status from platform_firm where key = '${newKey}'`) === "PROVISIONING" && (await nl.locator("header [data-firm-logo]").count()) === 0 && bad.length === 0, { up: up2.status, bad });

  // ------------------------------------------------------------------------------------- H5: any staff, own firm only
  const tEmail = sql("select email from platform_staff where actor_id = 'user-O'");
  const officer = await fetch(`${BASE}/api/platform/branding/header`, { headers: { authorization: `Bearer ${await token("sample-firm", tEmail)}` } });
  const ob = await officer.json() as { name?: string; logo?: unknown; key?: unknown };
  ok("IR-3 H5 pass: a Case Officer reads their own firm's name for the header (no settings key needed), and no key in it", officer.status === 200 && ob.name === sName && !JSON.stringify(ob).includes("sample-firm\""), ob);
  const mine = await (await fetch(`${BASE}/api/platform/branding/header`, { headers: { authorization: `Bearer ${await token(newKey, email)}` } })).json() as { name?: string };
  ok("IR-3 H5 fail: the new firm's Owner reads their own firm, never another's", mine.name === firmName, mine);
  const none = await fetch(`${BASE}/api/platform/branding/header`);
  ok("IR-3 H5 fail: with no session the read is refused (401)", none.status === 401, none.status);
  ok("IR-3: no page error on any page", errors.length === 0, errors.join(" | ") || undefined);
} catch (e) {
  ok("IR-3: the check ran to its end", false, String(e));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
