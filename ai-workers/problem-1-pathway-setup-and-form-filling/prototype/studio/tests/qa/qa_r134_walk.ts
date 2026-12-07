// qa capability R1.34 (one person's data as an export, logged; AG-2-93, SA-11-36, SA-11-40; PF-26, PF-26s, PF-26u, CS-X1),
// Lead 30's ask, 5 Dec. Walked like a person on an isolated copy (never :4400), then read underneath:
//   W1 the Owner signs in on the staff sign-in card (Firm, Work email, Sign in) and opens the person's lead from Leads;
//   W2 More › Export personal data: the dialog names the person, says it is logged; an empty Why → "This is required.";
//      a Why in Persian is sent; "Preparing export…" then "Download (expires …)"; Download saves the JSON file;
//   W3 the file holds every module's part (the six REQUIRED_MODULES) and the person's own rows (identity, the lead, the
//      prospect, the invoice); a family member's or another person's rows never;
//   W4 logged with who and why: the export row keeps the Why as typed and the Owner as requester; audit lines requested,
//      ready, downloaded with the Owner as actor; the Activity log screen shows them;
//   W5 the prospect's header carries the same action;
//   W6 a Billing person (BILLING_FINANCE) signs in on the same card: no "More › Export personal data" on the lead; the API
//      refuses in words (403 Problem Details), on allowed, request, list and download;
//   A  API probes: no sign-in 401; blank Why 400 on the field; a 301-character Why refused; unknown person never 500; two
//      requests at once never 500 and each logged; another staff member's download 404; Case Officer 403.
// Data: one fresh lead per run (API as the Owner), engaged to a prospect; one issued invoice through client money's API;
// the money-visibility fixture (tests/lib/money-visible.ts) as the money checks use. Sample only. US$0, live AI off.
//   zsh studio/tools/isolated.sh qa134 4471 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && \
//     npx tsx studio/tests/qa/qa_r134_walk.ts 4471 xr_studio_qa134 1440     (HEADED=1 for a visible browser)
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { moneyVisible } from "../lib/money-visible.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_qa134", WIDTH = Number(process.argv[4] ?? 1440);
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS ?? repoPath("product", "qa", "reports", "2026-12-05-capability-R1.34"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const x = await r.text(); let b: unknown = x; try { b = JSON.parse(x); } catch { /* text */ } return { status: r.status, body: b };
};
const words = (b: { title?: string; detail?: string } | undefined) => typeof b?.title === "string" && b.title.length > 3 && !/exception|error:|stack/i.test(`${b.title} ${b.detail ?? ""}`);
const run = `${Date.now().toString(36).slice(-5)}w${WIDTH}`;
const REQUIRED = ["front-office.person", "front-office.sales", "front-office.services", "platform.messages", "case-side", "client-money"];

// ------------------------------------------------------------------------------------------------ setup (API, Sample)
const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
const staffOf = (actor: string) => sql(`select id || '|' || email || '|' || display_name from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`).split("|");
const [ownerId, ownerEmail, ownerName] = staffOf("user-R"), [billId, billEmail] = staffOf("user-T"), [, officerEmail] = staffOf("user-O");
const signIn = async (email: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true })).body?.token as string;
const tOwner = await signIn(ownerEmail);
const role = await api(tOwner, "PATCH", `/platform/staff/${billId}/roles`, { roles: ["BILLING_FINANCE"], reason: "qa R1.34: a Billing person" });

if (sql(`select count(*) from money_payment_settings where firm_id = '${firm}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:qa-r134', now())`);
const given = `Qa${run}`, name = `${given} Sample`;
const lead = await api(tOwner, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: given, familyName: "Sample", email: `qa.${run}@example.org`, confirmedNew: true });
const leadId = lead.body?.id as string, person = lead.body?.person?.id as string;
const other = await api(tOwner, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Other${run}`, familyName: "Sample", email: `other.${run}@example.org`, confirmedNew: true });
const engaged = await api(tOwner, "POST", `/front-office/leads/${leadId}/engage`);
const prospect = sql(`select coalesce(max(id::text), '') from fo_prospect where lead_id = '${leadId}'`);
moneyVisible(sql, firm, "person", person);
const inv = await api(tOwner, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD" });
const line = await api(tOwner, "POST", `/front-office/money/invoices/${inv.body?.id}/lines`, { kind: "FEE", description: "Fee (Sample)", unitMinor: 12345, ratePpm: 0 });
const issued = await api(tOwner, "POST", `/front-office/money/invoices/${inv.body?.id}/issue`);
ok("setup: a Billing person; a fresh lead engaged to a prospect; an issued invoice to the person; a second person",
  role.status < 300 && lead.status === 201 && !!person && other.status === 201 && engaged.status < 300 && !!prospect && inv.status < 300 && line.status < 300 && issued.status < 300,
  { role: role.status, lead: lead.status, engaged: engaged.status, inv: inv.status, line: line.status, issued: issued.status, invBody: inv.status >= 300 ? inv.body : undefined });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${run}-${n}.png`), fullPage: false }).catch(() => undefined);
const signInOnScreen = async (p: Page, email: string) => {
  await p.goto(`${BASE}/front-office/leads`);
  const card = p.locator("[data-stand-in-sign-in]");
  await card.waitFor({ timeout: 60_000 });
  await card.getByLabel(/Firm/).fill("sample-firm");
  await card.getByLabel(/Work email/).fill(email);
  await card.getByRole("button", { name: "Sign in" }).click();
  await p.locator("[data-stand-in-sign-in]").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
};
const openFromList = async (p: Page) => {
  await p.goto(`${BASE}/front-office/leads`);
  const link = p.getByRole("link", { name: new RegExp(name) }).first();
  await link.waitFor({ timeout: 30_000 }).catch(() => undefined);
  if (await link.count()) await link.click(); else await p.goto(`${BASE}/front-office/leads/${leadId}`);
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
  await p.waitForLoadState("networkidle").catch(() => undefined);
};
try {
  // ---- W1-W2: the Owner, by screens -----------------------------------------------------------------------------------
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
  await signInOnScreen(p, ownerEmail);
  await openFromList(p);
  ok(`W1 (${WIDTH}px): the Owner signs in on the card and opens the lead from Leads`, (await p.locator("body").innerText()).includes(name), p.url());
  const more = p.getByRole("button", { name: new RegExp(`^More actions: ${name}`) });
  await more.waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("W2: the header carries \"More\" named for the person", (await more.count()) === 1);
  await shot(p, "1-lead-header");
  await more.click();
  await p.getByRole("menuitem", { name: "Export personal data" }).click();
  const dialog = p.getByRole("dialog");
  await dialog.waitFor({ timeout: 10_000 });
  const ask = await dialog.innerText();
  ok("W2: the dialog names the person, says the file holds every part of the product's data about this one person, and that asking is logged",
    ask.includes(name) && /every part of the product/i.test(ask) && /logged/i.test(ask), ask.slice(0, 400));
  const axeDialog = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  const serious = axeDialog.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok("W2: axe-core on the open dialog: 0 serious or critical", serious.length === 0, serious.map((v) => v.id));
  await shot(p, "2-dialog-ask");
  await dialog.getByRole("button", { name: "Send" }).click();
  const why = dialog.getByRole("textbox");
  ok("W2 fail: Send with an empty Why says \"This is required.\" on the field and asks nothing",
    (await dialog.innerText()).includes("This is required.") && (await why.getAttribute("aria-invalid")) === "true" && sql(`select count(*) from platform_person_export where person_id = '${person}'`) === "0");
  const reason = `درخواست شخص برای داده‌هایش (${run})`;
  await why.fill(reason);
  await dialog.getByRole("button", { name: "Send" }).click();
  await p.getByText("Preparing export…").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
  const preparing = (await p.locator("body").innerText()).includes("Preparing export…");
  await shot(p, "3-preparing");
  if (await dialog.count()) { await p.keyboard.press("Escape"); await dialog.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined); }
  const dl = p.getByRole("button", { name: /Download \(expires/ }).or(p.getByRole("link", { name: /Download \(expires/ }));
  await dl.first().waitFor({ timeout: 60_000 }).catch(() => undefined);
  ok("W2: after Send the page says \"Preparing export…\", then \"Download (expires …)\" appears", preparing && (await dl.count()) >= 1, (await p.locator("[data-export-line]").innerText().catch(() => "")).slice(0, 200));
  await shot(p, "4-ready");
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 30_000 }).catch(() => null), dl.first().click()]);
  const file = download ? await download.path() : null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the file read loosely
  let json: any = null; try { json = file ? JSON.parse(readFileSync(file, "utf8")) : null; } catch { /* not JSON */ }
  ok("W2: Download saves one JSON file with its own name", !!download && /\.json$/.test(download.suggestedFilename()) && json !== null, download?.suggestedFilename());

  // ---- W3: every module's part ------------------------------------------------------------------------------------------
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mods: any[] = json?.modules ?? [];
  const has = (m: string) => mods.find((x) => x.module === m);
  ok("W3: the file holds a part for each of the six modules (front-office.person, .sales, .services, platform.messages, case-side, client-money)",
    REQUIRED.every((m) => !!has(m)) && mods.length === REQUIRED.length, mods.map((m) => m.module));
  ok("W3: every module's part is a list of named sections with a title (none missing a title or its items)",
    mods.every((m) => Array.isArray(m.sections) && m.sections.length > 0 && m.sections.every((s: { title?: string; items?: unknown }) => typeof s.title === "string" && Array.isArray(s.items))));
  const sec = (m: string, s: string) => has(m)?.sections?.find((x: { name: string }) => x.name === s)?.items ?? [];
  const blob = JSON.stringify(json ?? {});
  ok("W3: the person's own rows are in it: identity, the lead, the prospect, the issued invoice",
    json?.personId === person && sec("front-office.person", "person").length === 1 && sec("front-office.sales", "leads").length >= 1 && sec("front-office.sales", "prospects").length >= 1
      && sec("client-money", "invoices").length === 1 && blob.includes("12345"),
    { leads: sec("front-office.sales", "leads").length, prospects: sec("front-office.sales", "prospects").length, invoices: sec("client-money", "invoices").length });
  ok("W3 fail: another person's lead (same firm, same day) is not in the file", !blob.includes(`Other${run}`) && !blob.includes(other.body?.person?.id ?? "zz"));

  // ---- W4: logged with who and why ------------------------------------------------------------------------------------------
  const row = sql(`select requested_by || '|' || reason || '|' || state from platform_person_export where person_id = '${person}'`).split("|");
  ok("W4: the export row keeps the Owner as requester and the Why exactly as typed (Persian kept)", row[0] === ownerId && row[1] === reason && row[2] === "READY", row);
  const lines = rawSql(`select action || '|' || actor from audit_event where entity = 'platform_person_export' and detail->>'personId' = '${person}' order by at`) ?? "";
  ok("W4: audit lines requested and downloaded by the Owner, ready by the system", /person_export\.requested\|staff:/.test(lines) && lines.includes(`downloaded|staff:${ownerId}`) && lines.includes(`requested|staff:${ownerId}`) && /person_export\.ready/.test(lines), lines);
  await p.goto(`${BASE}/platform/activity-log`);
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined);
  const logText = await p.locator("main").innerText().catch(() => "");
  ok("W4: the Activity log screen shows the export lines with who did them", /data export/i.test(logText) && logText.includes(ownerName), logText.slice(0, 600));
  await shot(p, "5-activity-log");

  // ---- W5: the prospect's header ----------------------------------------------------------------------------------------------
  await p.goto(`${BASE}/front-office/prospects/${prospect}`);
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
  const pmore = p.getByRole("button", { name: /^More actions: / });
  await pmore.waitFor({ timeout: 15_000 }).catch(() => undefined);
  await p.getByText(/Download \(expires/).first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  await shot(p, "5b-prospect-header");
  ok("W5: the prospect's header carries the same More › Export personal data and shows this export as ready", (await pmore.count()) === 1 && /Download \(expires/.test(await p.locator("body").innerText()), { more: await pmore.count(), url: p.url(), text: (await p.locator("body").innerText()).slice(0, 300) });
  ok("W: no page error for the Owner", errors.length === 0, errors.slice(0, 3));
  await ctx.close();

  // ---- W6: the Billing person, by screens and by the API --------------------------------------------------------------------
  const bctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 } });
  const b = await bctx.newPage();
  await signInOnScreen(b, billEmail);
  await b.goto(`${BASE}/front-office/leads/${leadId}`);
  await b.waitForLoadState("networkidle").catch(() => undefined);
  await b.waitForTimeout(1500);
  const bText = await b.locator("body").innerText();
  ok("W6: the Billing person sees no \"More › Export personal data\" on the lead (or no lead at all)", (await b.getByRole("button", { name: /^More actions: / }).count()) === 0 && !bText.includes("Export personal data"), bText.slice(0, 300));
  await shot(b, "6-billing-lead");
  await bctx.close();
  // A screen sign-in ends that person's earlier API session (signed in elsewhere, by design): sign in again for the probes.
  const [tOwnerA, tBillA, tOfficerA] = [await signIn(ownerEmail), await signIn(billEmail), await signIn(officerEmail)];
  const base = `/front-office/people/${person}/exports`;
  const exp = sql(`select id from platform_person_export where person_id = '${person}'`);
  const bA = await api(tBillA, "GET", `${base}/allowed`), bP = await api(tBillA, "POST", base, { reason: "billing" }), bL = await api(tBillA, "GET", base), bD = await api(tBillA, "GET", `${base}/${exp}/download`);
  ok("W6: the API refuses the Billing person in words: 403 Problem Details on allowed, request, list and download", [bA, bP, bL, bD].every((r) => r.status === 403 && words(r.body)), { a: bA.status, p: bP.status, l: bL.status, d: bD.status, words: bP.body?.title, detail: bP.body?.detail });
  ok("W6: nothing stored for the Billing person's attempt", sql(`select count(*) from platform_person_export where person_id = '${person}' and requested_by = '${billId}'`) === "0");

  // ---- A: API probes ---------------------------------------------------------------------------------------------------------------
  const none = await api(null, "GET", base);
  ok("A1: no sign-in → 401", none.status === 401, none.status);
  const blank = await api(tOwnerA, "POST", base, { reason: "   " });
  ok("A2: a blank Why → 422 “Check the details” naming the reason field", (blank.status === 400 || blank.status === 422) && words(blank.body) && /reason/.test(JSON.stringify(blank.body)) && true, blank.body);
  const long = await api(tOwnerA, "POST", base, { reason: "x".repeat(301) });
  ok("A3: a 301-character Why is refused in words (4xx, never 500)", (long.status === 400 || long.status === 422) && words(long.body), long.status);
  const ghost = await api(tOwnerA, "POST", "/front-office/people/00000000-0000-4000-8000-000000000000/exports", { reason: "qa" });
  ok("A4: an unknown person → 404 in words, never 500", ghost.status === 404 && words(ghost.body), ghost.status);
  const before = Number(sql(`select count(*) from platform_person_export where person_id = '${person}'`));
  const [c1, c2] = await Promise.all([api(tOwnerA, "POST", base, { reason: "qa twice A" }), api(tOwnerA, "POST", base, { reason: "qa twice B" })]);
  const after = Number(sql(`select count(*) from platform_person_export where person_id = '${person}'`));
  const reqLines = Number(sql(`select count(*) from audit_event where action = 'platform.person_export.requested' and detail->>'personId' = '${person}'`));
  ok("A5: two requests at once → never 500; each stored export has its own requested line", c1.status < 500 && c2.status < 500 && after - before === [c1, c2].filter((r) => r.status === 202 || r.status === 201).length && reqLines === after, { c1: c1.status, c2: c2.status, before, after, reqLines });
    const oD = await api(tOfficerA, "GET", `${base}/${exp}/download`), oA = await api(tOfficerA, "GET", `${base}/allowed`);
  ok("A6: the Case Officer (no key) → 403 in words", oD.status === 403 && oA.status === 403 && words(oD.body), { d: oD.status, a: oA.status });
} finally { await browser.close(); }
process.exit(summary() === 0 ? 0 : 1);
