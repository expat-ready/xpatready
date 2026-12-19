// PF-22s part 5 (R1.95; BACKLOG PF-22s; concept #3862 as Lead 14 approved it 4 Dec; AG-2-23 rules 5, 6, 9, failure
// states, edge cases): the Views menu and More filters on the Leads and Pipeline filter bars, in a real browser against
// PF-22v's real routes (no fake API). Each business rule a pass and a fail:
//   BR-11 personal views: the Case Officer saves one by screens; a colleague's menu does not list it (and 404 on change);
//   BR-12 sharing: the Owner shares by screens, every staff member lists it under Shared; without the key "Everyone in the
//         firm" is off with the reason, and a shared POST is 403;
//   BR-13 never more than the viewer may see: the Owner opening the shared sources view sees the Walk-in prospect; the
//         Case Officer (view.own) opening it sees none of their own prospects, only "None of the prospects you may see
//         match this view" and the shared-view line, never all;
//   BR-14 a dropped part: a view with a live stage and a source opens with both; one naming a removed stage opens with
//         "1 filter part no longer applies", the stage named, the source still applied; a stale rename is 409, said;
//   BR-15 same names and leavers: two "Unassigned leads" both list, each labelled; a leaver's shared view still lists;
//   BR-16 a custom-field filter: More filters › Referral partner is Maple Law narrows the List (a removable chip); an
//         unknown cf word in the address is "This filter could not be used", the rest applied, and Remove it clears it.
// Plus frame M (the Board applies a sources-only view, any other part opens the List and says so), keyboard (↓ opens,
// Escape closes back to Views), axe-core WCAG 2.2 A/AA and no sideways scroll at 375, 1024 and 1440 px. US$0, no model call.
//   zsh studio/tools/isolated.sh screens_pf22s 4531 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf22s_views_browser.ts 4531 xr_studio_screens_pf22s
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { openLeadFilters } from "./lib/lead-filters.ts";
import { readValue, trimText as serverTrim } from "../ports/custom-fields.ts";
import { cfProblem, cfWords, type CustomField } from "../web/src/modules/platform/saved-views/contract.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4531), DBNAME = process.argv[3] ?? "xr_studio_screens_pf22s";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-22s", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const rec = recorder(), { summary } = rec;
/** A FAIL also prints the end of its detail (the recorder keeps the first 260 characters; a page's words end in the list). */
const ok = (name: string, c: unknown, detail?: unknown) => { const r = rec.ok(name, c, detail); if (!r && detail !== undefined) console.log(`      … ${JSON.stringify(detail).slice(-900)}`); return r; };
// Copilot's review of d99898215: the page's cf checks and words say what the server says (studio ports/custom-fields.ts and
// api/src/platform/custom-fields/filter.ts), so an address value the list would refuse 422 is refused on the page (frame L).
{
  const day: CustomField = { key: "d", label: "Day", type: "DATE", options: [] }, text: CustomField = { key: "t", label: "Note", type: "TEXT", options: [] }, yes: CustomField = { key: "y", label: "Paid", type: "CHECKBOX", options: [] };
  const days = ["0000-01-01", "0001-01-01", "2026-02-29", "2028-02-29", "9999-12-31"], blanks = ["\u200b", "\u0085", "\u3000 ", " a\u200b", "x"];
  ok("Copilot r4795955526 fail: a date before year 1 is refused on the page as the server refuses it", cfProblem(day, ["0000-01-01..2026-01-01"], "d") !== null
    && days.every((d) => (cfProblem(day, [d], "d") === null) === ("value" in readValue({ type: "DATE", options: [], label: "Day" }, d))), days.map((d) => [d, cfProblem(day, [d], "d")]));
  ok("Copilot r4795955548 fail: a text value of only blanks the database trims (U+200B, U+0085) is refused on the page", cfProblem(text, ["\u200b"], "t") !== null
    && blanks.every((v) => (cfProblem(text, [v], "t") === null) === (serverTrim(v) !== "")), blanks.map((v) => [v, cfProblem(text, [v], "t")]));
  ok("Copilot r4795955585 fail: yes, YES and TRUE read Yes, no and False read No, as the server applies them", ["true", "yes", "YES", "TRUE"].every((v) => cfWords(yes, [v]) === "Yes") && ["false", "no", "False"].every((v) => cfWords(yes, [v]) === "No"),
    ["yes", "YES", "TRUE", "no"].map((v) => cfWords(yes, [v])));
}
// Fresh review 2, Nit 1: the list's request check (filter.ts customFieldQuery: cfText, at most 500 code units, storable,
// at most 100 values) refuses these before any field rule, so the page refuses them too, never the whole-list error.
{
  const text: CustomField = { key: "t", label: "Note", type: "TEXT", options: [] }, pick: CustomField = { key: "p", label: "Partner", type: "MULTI_SELECT", options: ["A"] };
  const asked: [CustomField, string[]][] = [[text, ["a\u0000b"]], [text, [" ".repeat(300) + "abc" + " ".repeat(198)]], [text, ["\ud800x"]], [pick, Array(101).fill("A")]];
  ok("Fresh review 2 Nit 1 fail: a NUL, a lone surrogate, a value over 500 characters (501 that trim to 3) or over 100 values is refused on the page; 500 is kept", asked.every(([f, v]) => cfProblem(f, v, f.key) !== null)
    && cfProblem(text, ["x".repeat(200)], "t") === null && cfProblem(text, [" ".repeat(300) + "abc" + " ".repeat(197)], "t") === null && cfProblem(pick, Array(100).fill("A"), "p") === null, asked.map(([f, v]) => cfProblem(f, v, f.key)));
}
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
ok("PF-22s setup: the Sample firm and its front office are seeded", !!A && fo.failed.length === 0, fo.failed);
// The firm lets people see all (AG-2-13c rule 9); the Case Officer role here lacks agent/prospect:view.all (this copy's
// database only), so the Case Officer is a view.own viewer and the Owner sees every prospect (BR-13).
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:PF-22s-test", workspaceId: await platformAuditWorkspaceId(db), reason: "PF-22s test: the Owner sees all" });
sql(`delete from platform_role_permission where role = 'CASE_OFFICER' and permission_key = 'agent/prospect:view.all' returning 1`);
const staffOf = (actor: string) => { const [id, email, name] = sql(`select id || '|' || email || '|' || display_name from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email, name }; };
const R = staffOf("user-R"), T = staffOf("user-T"), O = staffOf("user-O");   // Owner (shares), Case Manager (no share key), Case Officer (view.own)
const LEAVER_EMAIL = `pf22s-leaver-${run}@sample-firm.example.com`;
const LEAVER = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${LEAVER_EMAIL}', 'Sample Leaver ${run}', 'pf22s-leaver-${run}', now()) returning id`);
sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${LEAVER}', 'ADMIN', 'seed:PF-22s-test') returning 1`);
async function signIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tok = { R: await signIn(R.email), T: await signIn(T.email), O: await signIn(O.email), L: await signIn(LEAVER_EMAIL) };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads any answer
const api = async (t: string, method: string, path: string, json?: unknown): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(json === undefined ? {} : { "content-type": "application/json" }) }, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await r.text(); let body: unknown = text; try { body = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body };
};
const SV = "/platform/saved-views", PIPE = "fo.pipeline.individual", LEADS = "fo.sales.leads";
const viewsOf = async (t: string, list = PIPE) => (await api(t, "GET", `${SV}?list=${list}`)).body as { personal: { id: string; name: string; version: string }[]; shared: { id: string; name: string }[] };

// The data: two prospects of the Case Officer (source Phone call), one of the Case Manager from a source only they have.
const prospect = async (t: string, given: string, source: string) => {
  const l = await api(t, "POST", "/front-office/leads", { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}@pf22s.example.org`, source });
  const p = await api(t, "POST", `/front-office/leads/${l.body.id}/engage`);
  return { lead: l, id: p.body?.id as string, given };
};
const WALKIN = `Walk-in ${run}`;
const ana = await prospect(tok.O, `Ana${run}`, "Phone call"), ben = await prospect(tok.O, `Ben${run}`, "Phone call"), cleo = await prospect(tok.T, `Cleo${run}`, WALKIN);
ok("PF-22s setup: three prospects engaged (two the Case Officer's, one the Case Manager's from their own source)", !!ana.id && !!ben.id && !!cleo.id, [ana.lead.status, ben.lead.status, cleo.lead.status]);
const field = await api(tok.R, "POST", "/platform/custom-fields", { kind: "fo_prospect", label: "Referral partner", type: "SELECT", options: ["Maple Law", "Northgate Legal"] });
const KEY = field.body?.key ?? field.body?.fields?.[0]?.key ?? "referral_partner";
const v0 = await api(tok.O, "GET", `/platform/custom-fields/values/fo_prospect/${ana.id}`);
const put = await api(tok.O, "PUT", `/platform/custom-fields/values/fo_prospect/${ana.id}`, { version: v0.body?.version, values: { [KEY]: "Maple Law" } });
ok("PF-22s setup: the Owner adds Referral partner; Ana's is Maple Law", field.status === 201 && put.status === 200, [field.status, put.status, JSON.stringify(put.body).slice(0, 200)]);
const board = await api(tok.R, "GET", "/front-office/pipelines/INDIVIDUAL/board");
const firstStage = (board.body?.stages ?? []).find((s: { kind: string }) => s.kind === "ACTIVE") as { key: string; label: string };

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(t: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  // QA-929: PF22S_CPU_SLOWDOWN=4 runs every page with the CPU throttled (the racing-check proof in the PR).
  if (process.env.PF22S_CPU_SLOWDOWN) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.PF22S_CPU_SLOWDOWN) });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  ok(`${name}: axe finds no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const noSideways = async (name: string, p: Page) => ok(`${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
/** The page's words once its lists settled (the loading lines gone). */
const words = async (p: Page) => {
  await p.waitForLoadState("networkidle");
  // the list drawn: its rows, its cards, or its empty line (the loading skeleton has no words to wait on); a timeout throws
  await p.locator("main").locator("[data-prospect-row], [data-lead-row], [data-card], [data-empty], [role=alert]").first().waitFor({ timeout: 20_000 });
  return p.locator("main").innerText();
};
const openList = async (p: Page, q = "") => { await p.goto(`${BASE}/front-office/pipeline?view=list${q}`); await p.locator("[data-views-open]").first().waitFor({ timeout: 30_000 }); return words(p); };
const openMenu = async (p: Page) => { await p.locator("[data-views-open]").first().click(); await p.locator("[data-views-pop]").waitFor(); await p.waitForFunction(() => !document.querySelector("[data-views-pop]")?.textContent?.includes("Loading your views")); };
/** Opens a view from the menu; the Views button names it once the address holds it (the list then reloads). */
const applyView = async (p: Page, name: string) => { await openMenu(p); await p.locator(`[data-view-row="${name}"] [data-apply-view]`).first().click(); await p.locator("[data-views-open]", { hasText: name }).waitFor({ timeout: 10_000 }); return words(p); };
/** Waits until the page no longer shows these words (a list narrowed); a timeout throws. */
const gone = (p: Page, s: string) => p.waitForFunction((x) => !document.querySelector("main")?.textContent?.includes(x), s, { timeout: 15_000 });
let savedParts = "";
const saveView = async (p: Page, name: string, shared = false) => {
  await openMenu(p); await p.locator("[data-save-view-open]").click();
  savedParts = await p.locator("[data-view-parts]").innerText();
  await p.locator("[data-view-name]").fill(name); if (shared) await p.locator("[data-share-firm]").check();
  await p.locator("[data-save-view]").click(); await p.locator("[data-view-said]").waitFor({ timeout: 10_000 });
};
const menuText = async (p: Page) => { await openMenu(p); const t = await p.locator("[data-views-pop]").innerText(); await p.keyboard.press("Escape"); return t; };

// ------------------------------------------------------------------ BR-16 pass: More filters › Referral partner
const officer = await pageAs(tok.O);
let t = await openList(officer);
ok("PF-22s setup: the Case Officer's List shows both of their prospects and not the Case Manager's", t.includes(ana.given) && t.includes(ben.given) && !t.includes(cleo.given), t);
await officer.locator("[data-more-filters]").click();
await officer.getByLabel("Field", { exact: true }).selectOption({ label: "Referral partner" });
await officer.getByRole("checkbox", { name: "Maple Law" }).check();
await officer.getByRole("button", { name: "Apply filter" }).click();
await gone(officer, ben.given); t = await words(officer);
ok("PF-22s BR-16 pass: More filters › Referral partner is Maple Law: a chip, and the List shows Ana, not Ben", (await officer.locator(`[data-cf-chip="${KEY}"]`).count()) === 1 && t.includes(ana.given) && !t.includes(ben.given), [officer.url(), t]);

// ------------------------------------------------------------------ BR-11: personal views
const MINE = `My referrals ${run}`;
await saveView(officer, MINE);
const oViews = await viewsOf(tok.O);
const mine = oViews.personal.find((v) => v.name === MINE);
const partsSaid = savedParts;
ok("PF-22s BR-11 pass: the Case Officer saves the filter as a view by screens; it lists under Your views, holding the custom-field part (the panel said \"Referral partner is Maple Law\")", partsSaid.includes("Referral partner is Maple Law") && !!mine && /Your views[\s\S]*My referrals/.test(await menuText(officer)) && new URL(officer.url()).searchParams.get("saved") === mine.id, oViews);
await shot(officer, "pf22s-saved-1440");
const manager = await pageAs(tok.T);
await openList(manager);
const tMenu = await menuText(manager);
const otherPatch = await api(tok.T, "PATCH", `${SV}/${mine?.id}`, { name: "Not yours" });
ok("PF-22s BR-11 fail: the Case Manager's menu does not list the Case Officer's view, and changing it is 404", !tMenu.includes(MINE) && otherPatch.status === 404, [tMenu.slice(0, 200), otherPatch.status]);
// reopened after a reload, from the Views menu
await openList(officer); t = await applyView(officer, MINE);
ok("PF-22s BR-11 pass: after a reload the Case Officer opens it from Views: \"Views: My referrals\", the List filtered again", /Views: My referrals/.test(t) && t.includes(ana.given) && !t.includes(ben.given), t);
// Changed, then Discard changes
await officer.locator(`[data-cf-chip="${KEY}"] button`).click(); await officer.locator("[data-view-changed]").waitFor({ timeout: 10_000 }); await words(officer);
const changedShown = await officer.locator("[data-view-changed]").count() === 1;
await officer.locator("[data-discard]").click(); await gone(officer, ben.given); t = await words(officer);
ok("PF-22s frame E: removing the chip marks the view Changed; Discard changes puts the saved filter back", changedShown && (await officer.locator("[data-view-changed]").count()) === 0 && !t.includes(ben.given), t);

// ------------------------------------------------------------------ BR-12: sharing
const WALK = `Walk-ins ${run}`;
const owner = await pageAs(tok.R);
await openList(owner, `&source=${encodeURIComponent(WALKIN)}`);
await saveView(owner, WALK, true);
const sharedId = (await viewsOf(tok.R)).shared.find((v) => v.name === WALK)?.id;
await openList(officer, `&source=${encodeURIComponent("Phone call")}`);
ok("PF-22s BR-12 pass: the Owner shares \"Walk-ins\" by screens; the Case Officer's menu lists it under Shared with the firm, made by the Owner", !!sharedId && ((m) => m.includes("Shared with the firm") && m.indexOf(WALK) > m.indexOf("Shared with the firm") && m.includes(`made by ${R.name}`))(await menuText(officer)), sharedId);
await openMenu(officer); await officer.locator("[data-save-view-open]").click();
await officer.locator("[data-view-name]").waitFor();
const offWithReason = await officer.locator("[data-share-firm]").isDisabled() && (await officer.locator("[data-share-why]").innerText()).includes("Sharing with the firm needs an Owner or Admin.");
await axe("PF-22s save panel (1440 px)", officer); await shot(officer, "pf22s-save-panel-1440");
await officer.keyboard.press("Escape");
const sharePost = await api(tok.O, "POST", SV, { requestId: randomUUID(), list: PIPE, name: "Mine shared", filter: { source: "Phone call" }, shared: true });
ok("PF-22s BR-12 fail: in the Case Officer's save panel \"Everyone in the firm\" is off with the reason; a shared POST is 403 SHARE_NOT_ALLOWED", offWithReason && sharePost.status === 403 && sharePost.body?.code === "SHARE_NOT_ALLOWED", sharePost);
ok("PF-22s BR-12 fail: a shared view's row offers the Case Officer no actions (only the share-key holder changes it)", (await officer.locator(`[data-view-row="${WALK}"] [data-view-actions]`).count()) === 0);

// ------------------------------------------------------------------ BR-13: never more than the viewer may see
await openList(owner); t = await applyView(owner, WALK);
ok("PF-22s BR-13 pass: the Owner opens the shared \"Walk-ins\": the List shows Cleo (the Walk-in prospect) only", t.includes(cleo.given) && !t.includes(ana.given), t);
await openList(officer); t = await applyView(officer, WALK);
ok("PF-22s BR-13 fail: the Case Officer (view.own) opening the shared sources view never sees all: none of their own prospects, \"None of the prospects you may see match this view\" and the shared-view line",
  !t.includes(ana.given) && !t.includes(ben.given) && !t.includes(cleo.given) && t.includes("None of the prospects you may see match this view.") && t.includes("This view shows only the prospects you may see.") && t.includes("your role shows your own prospects"), t);
await axe("PF-22s empty shared view (1440 px)", officer); await shot(officer, "pf22s-view-own-empty-1440");
// The same view on the Board (review r1 Important 1): a sources-only view stays on the Board, and shows nothing there too.
await officer.goto(`${BASE}/front-office/pipeline`); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 }); await words(officer);
t = await applyView(officer, WALK);
ok("PF-22s BR-13 fail (Board): the Case Officer opening the shared sources view on the Board sees no card of theirs, only \"None of the prospects you may see match this view\"",
  !new URL(officer.url()).searchParams.has("view") && (await officer.locator("[data-card]").count()) === 0 && t.includes("None of the prospects you may see match this view."), t);

// ------------------------------------------------------------------ BR-14: a part that no longer applies; a stale change
const LIVE = `Stage and source ${run}`, GONE = `Consult and phone ${run}`;
const live = await api(tok.O, "POST", SV, { requestId: randomUUID(), list: PIPE, name: LIVE, filter: { stage: firstStage.key, source: "Phone call" } });
// A stage removed after the view was saved: written straight to the table, as a view saved before the removal stands.
sql(`insert into plat_saved_view (id, firm_id, owner_staff_id, list_kind, name, filter, columns, created_by, updated_at) values (gen_random_uuid(), '${A}', '${O.id}', '${PIPE}', '${GONE}', '{"stage": "CONSULT_GONE", "source": "Phone call"}'::jsonb, '[]'::jsonb, '${O.id}', now()) returning 1`);
await openList(officer); t = await applyView(officer, LIVE);
ok("PF-22s BR-14 pass: a view with a live stage and a source opens with both applied (Stage select set, Ana and Ben listed)", live.status === 201 && (await officer.getByLabel("Stage", { exact: true }).inputValue()) === firstStage.key && t.includes(ana.given) && (await officer.locator("[data-view-dropped]").count()) === 0, [live.status, t]);
await openList(officer); t = await applyView(officer, GONE);
ok("PF-22s BR-14 fail: the view naming a removed stage opens with \"1 filter part no longer applies\", the stage named dropped, the source still applied",
  t.includes("1 filter part no longer applies") && t.includes("The stage “CONSULT_GONE” was removed.") && new URL(officer.url()).searchParams.get("source") === "Phone call" && !new URL(officer.url()).searchParams.get("stage") && t.includes(ana.given), t);
await shot(officer, "pf22s-dropped-1440");
// stale: the menu holds the version as read; the view is renamed elsewhere; Rename on screen is refused 409 and said
await openList(officer); await openMenu(officer);
await api(tok.O, "PATCH", `${SV}/${live.body.id}`, { name: `${LIVE} (elsewhere)` });
await officer.locator(`[data-view-row="${LIVE}"] [data-view-actions]`).click();
await officer.getByRole("button", { name: "Rename…" }).click();
await officer.locator("[data-rename-name]").fill(`${LIVE} renamed`); await officer.locator("[data-rename-save]").click();
await officer.locator("[data-view-failed]").waitFor({ timeout: 10_000 });
const staleSaid = await officer.locator("[data-view-failed]").innerText();
ok("PF-22s BR-14 fail (stale): a rename on a view changed since the menu was read is refused 409 and said, with Reload; the other rename stands",
  /Someone changed this view after you opened it/.test(staleSaid) && (await officer.locator("[data-reload-views]").count()) === 1 && sql(`select name from plat_saved_view where id = '${live.body.id}'`) === `${LIVE} (elsewhere)`, staleSaid);
await officer.locator("[data-reload-views]").click(); await words(officer);
await openMenu(officer);
await officer.locator(`[data-view-row="${LIVE} (elsewhere)"] [data-view-actions]`).click();
await officer.getByRole("button", { name: "Rename…" }).click();
await officer.locator("[data-rename-name]").fill(`${LIVE} renamed`); await officer.locator("[data-rename-save]").click();
await officer.locator("[data-view-said]").waitFor({ timeout: 10_000 });
ok("PF-22s BR-14 pass (after Reload): the rename goes through", sql(`select name from plat_saved_view where id = '${live.body.id}'`) === `${LIVE} renamed`);

// ------------------------------------------------------------------ BR-15: same names, and a leaver's shared view
const SAME = `Unassigned leads ${run}`;
const a1 = await api(tok.O, "POST", SV, { requestId: randomUUID(), list: LEADS, name: SAME, filter: { from: "2026-01-01" } });
const a2 = await api(tok.R, "POST", SV, { requestId: randomUUID(), list: LEADS, name: SAME, filter: { from: "2026-02-01" }, shared: true });
const LEFT = `Leaver's view ${run}`;
const a3 = await api(tok.L, "POST", SV, { requestId: randomUUID(), list: LEADS, name: LEFT, filter: { from: "2026-03-01" }, shared: true });
sql(`update platform_staff set status = 'DEACTIVATED' where id = '${LEAVER}' returning 1`);
await officer.goto(`${BASE}/front-office/leads`); await openLeadFilters(officer); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 }); await words(officer);   // UI-5: Views sit under Filters
const lm = await menuText(officer);
ok("PF-22s BR-15 pass: two views called \"Unassigned leads\" both list on Leads, one Yours, one Shared · made by the Owner",
  a1.status === 201 && a2.status === 201 && (lm.match(new RegExp(SAME, "g")) ?? []).length === 2 && /Yours/.test(lm) && lm.includes(`made by ${R.name}`), lm.slice(0, 400));
ok("PF-22s BR-15 fail-if-gone: a leaver's shared view still lists, made by a former staff member", a3.status === 201 && new RegExp(`${LEFT}\\s*Shared · made by a former staff member`).test(lm), lm.slice(0, 400));
await openMenu(officer); await axe("PF-22s Views menu open on Leads (1440 px)", officer); await shot(officer, "pf22s-leads-menu-1440"); await officer.keyboard.press("Escape");

// ------------------------------------------------------------------ BR-16 fail: an unknown cf word in the address
t = await openList(officer, `&source=${encodeURIComponent("Phone call")}&cf.nothing_here=x`);
ok("PF-22s BR-16 fail: an unknown cf word in the address: \"This filter could not be used\", named; the other filters are applied (Ana and Ben listed), no list error",
  t.includes("This filter could not be used") && t.includes("“nothing_here”") && t.includes(ana.given) && t.includes(ben.given) && !/Check the filter/.test(t), t);
await officer.locator('[data-cf-remove="nothing_here"]').click(); await words(officer);
ok("PF-22s BR-16: Remove it takes the word out of the address", !new URL(officer.url()).searchParams.has("cf.nothing_here"));

// Leads with a custom-field filter alone (review r1 Important 2): no "Clear owner and dates" (it would clear nothing), the
// empty line names the filters, and the chip is the way to take it off.
const nick = await api(tok.R, "POST", "/platform/custom-fields", { kind: "fo_person", label: "Nickname", type: "TEXT" });
await officer.goto(`${BASE}/front-office/leads?view=all&cf.${nick.body?.key ?? "nickname"}=zz${run}`); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 });
t = await words(officer);
ok("PF-22s BR-16 fail (Leads): a custom-field filter alone shows no \"Clear owner and dates\"; the list says \"No leads match these filters.\" and the chip is there",
  nick.status === 201 && (await officer.locator("[data-clear-filters]").count()) === 0 && t.includes("No leads match these filters.") && (await officer.locator("[data-cf-chip]").count()) === 1, [nick.status, t]);

// Break r1 M2: a cf value the server would refuse (two values for a Number) is held back and said on screen, never a list error.
const budget = await api(tok.R, "POST", "/platform/custom-fields", { kind: "fo_prospect", label: "Budget", type: "NUMBER" });
t = await openList(officer, `&source=${encodeURIComponent("Phone call")}&cf.${budget.body?.key ?? "budget"}=1&cf.${budget.body?.key ?? "budget"}=2`);
ok("PF-22s BR-16 fail (break M2): two values for a Number field: \"This filter could not be used\", the other filters applied (Ana and Ben), no list error",
  budget.status === 201 && t.includes("This filter could not be used") && t.includes("One range for “Budget”") && t.includes(ana.given) && t.includes(ben.given) && !/Check the filter/.test(t), [budget.status, t]);

// Break r1 M1: with ?saved= in the address, the list waits for the views, and if they cannot be loaded it shows nothing, said.
await officer.route("**/api/platform/saved-views?*", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Down", detail: "Test: the views are down." }) }));
await officer.goto(`${BASE}/front-office/pipeline?view=list&saved=${live.body.id}`); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 });
t = await words(officer);
ok("PF-22s BR-13 fail (break M1): the saved views cannot be loaded: no prospect is drawn under the view, the page says why",
  (await officer.locator("[data-prospect-row]").count()) === 0 && t.includes("Your saved views could not be loaded"), t);
await officer.unroute("**/api/platform/saved-views?*");
// Review r2 R2-1: on the Board too, an empty view opened by link while the views load slowly never draws a card.
await officer.route("**/api/platform/saved-views?*", async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); await r.continue(); });
await officer.goto(`${BASE}/front-office/pipeline?saved=${sharedId}`); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 });
let cardsWhileLoading = 0;
for (let i = 0; i < 6; i++) { cardsWhileLoading = Math.max(cardsWhileLoading, await officer.locator("[data-card]").count()); await officer.waitForTimeout(500); }
t = await words(officer);
ok("PF-22s BR-13 fail (review r2 R2-1): the Board, with the views slow to load, draws no card of the Case Officer's before the empty view is known, then says it shows nothing",
  cardsWhileLoading === 0 && (await officer.locator("[data-card]").count()) === 0 && t.includes("None of the prospects you may see match this view."), [cardsWhileLoading, t]);
await officer.unroute("**/api/platform/saved-views?*");

// Break r1 M3: a shared Leads view of "Unassigned leads" opened by someone without that chip shows nothing, named, never their Mine.
const UNASSIGNED = `Only unassigned ${run}`;
await api(tok.R, "POST", SV, { requestId: randomUUID(), list: LEADS, name: UNASSIGNED, filter: { view: "unassigned" }, shared: true });
await officer.goto(`${BASE}/front-office/leads`); await openLeadFilters(officer); await officer.locator("[data-views-open]").waitFor({ timeout: 30_000 }); await words(officer);   // UI-5: Views sit under Filters
t = await applyView(officer, UNASSIGNED);
ok("PF-22s BR-13 fail (break M3): the Case Officer (no Unassigned leads chip) opening a shared Unassigned view sees no lead, and the part is named",
  (await officer.locator("[data-lead-row]").count()) === 0 && t.includes("This view filters by which leads in a way you cannot use here"), t);

// ------------------------------------------------------------------ Delete, by screens
await openList(officer); await openMenu(officer);
await officer.locator(`[data-view-row="${MINE}"] [data-view-actions]`).click();
await officer.getByRole("button", { name: "Delete…" }).click();
const delWords = await officer.getByRole("dialog").innerText();
await officer.locator("[data-confirm-delete]").click(); await officer.locator("[data-view-said]").waitFor({ timeout: 10_000 });
ok("PF-22s frame F: Delete asks first (\"Only the saved filters go\") and the view is gone", delWords.includes("Only the saved filters go.") && sql(`select count(*) from plat_saved_view where id = '${mine?.id}'`) === "0", delWords);

// ------------------------------------------------------------------ Frame M: the Board
await owner.goto(`${BASE}/front-office/pipeline`); await owner.locator("[data-views-open]").waitFor({ timeout: 30_000 }); await words(owner);
await applyView(owner, WALK);
ok("PF-22s frame M pass: on the Board a sources-only view applies there (still the Board, Cleo's card shown)", !new URL(owner.url()).searchParams.has("view") && (await owner.locator(`[data-card]`).filter({ hasText: cleo.given }).count()) === 1, owner.url());
const STAGEV = `Stage only ${run}`;
await api(tok.R, "POST", SV, { requestId: randomUUID(), list: PIPE, name: STAGEV, filter: { stage: firstStage.key } });
await owner.goto(`${BASE}/front-office/pipeline`); await owner.locator("[data-views-open]").waitFor({ timeout: 30_000 }); await words(owner);
t = await applyView(owner, STAGEV);
ok("PF-22s frame M fail: on the Board a view with a stage opens the List and says so (\"Opened in the List\", the stage named)", new URL(owner.url()).searchParams.get("view") === "list" && t.includes("Opened in the List") && /filters by stage, which the Board does not show/.test(t), t);
const stageViewId = (await viewsOf(tok.R)).personal.find((v) => v.name === STAGEV)?.id;
await owner.goto(`${BASE}/front-office/pipeline?saved=${stageViewId}`); await owner.locator("[data-opened-in-list]").waitFor({ timeout: 20_000 });
ok("PF-22s frame M fail (fresh review Nit): a Board address naming the stage view opens the List too, never the whole Board marked Changed", new URL(owner.url()).searchParams.get("view") === "list" && (await owner.locator("[data-view-changed]").count()) === 0, owner.url());
await owner.locator("[data-back-to-board]").click(); await words(owner);
ok("PF-22s frame M: Back to the Board returns to the Board", !new URL(owner.url()).searchParams.has("view"));

// ------------------------------------------------------------------ keyboard, sizes
await openList(officer);
// QA-929: the menu moves focus a tick later (setTimeout 0, in and back out), so every read waits on the focus state,
// never reads it in the same tick as the key press (the shape of QA-754 and QA-420).
const onViews = () => document.activeElement?.matches("[data-views-open]") === true;
const inMenu = () => !!document.activeElement?.closest("[data-views-pop]");
const until = (p: Page, f: () => boolean) => p.waitForFunction(f, null, { timeout: 10_000 }).then(() => true, () => false);
const keyboardRound = async (p: Page) => {
  await p.locator("[data-views-open]").focus(); await p.keyboard.press("ArrowDown");
  const opened = await p.locator("[data-views-pop]").waitFor({ timeout: 10_000 }).then(() => true, () => false) && await until(p, inMenu);
  await p.keyboard.press("Tab"); await p.keyboard.press("Escape");
  const sameTick = await p.evaluate(onViews);   // what the check read before QA-929
  const closed = await p.locator("[data-views-pop]").waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  return { opened, closed, back: closed && await until(p, onViews), sameTick };
};
let kb = await keyboardRound(officer);
ok("PF-22s keyboard: ↓ on Views opens the menu (focus inside it); Escape closes it and focus returns to Views", kb.opened && kb.closed && kb.back, kb);
// QA-929 fail: the menu's focus moves made 1.5 s late (a slow render): a same-tick read finds focus not yet on Views
// (the old check's FAIL), and the wait still finds it there.
await officer.evaluate(() => { const st = window.setTimeout; (window as unknown as { __st: typeof st }).__st = st;
  window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => st(f, ms ? ms : 1500, ...a)) as typeof window.setTimeout; });
kb = await keyboardRound(officer);
await officer.evaluate(() => { window.setTimeout = (window as unknown as { __st: typeof window.setTimeout }).__st; });
ok("PF-22s keyboard fail (QA-929): with the focus return 1.5 s late, a same-tick read is not yet on Views, and Escape still brings focus back to Views", kb.opened && kb.closed && kb.back && !kb.sameTick, kb);
// Fresh review Important: an 80-character view name, applied, wraps on Views at 375 px (no sideways scroll).
const LONG = `Long ${run} ${"referral partners and open consults ".repeat(3)}`.slice(0, 80).trim();
const longView = await api(tok.O, "POST", SV, { requestId: randomUUID(), list: PIPE, name: LONG, filter: { source: "Phone call" } });
{
  const p = await pageAs(tok.O, 375);
  await p.goto(`${BASE}/front-office/pipeline?view=list&source=${encodeURIComponent("Phone call")}&saved=${longView.body.id}`); await p.locator("[data-views-open]", { hasText: LONG }).waitFor({ timeout: 30_000 }); await words(p);
  await noSideways("PF-22s an 80-character view applied on the List (375 px)", p); await shot(p, "pf22s-long-name-375");
  await p.goto(`${BASE}/front-office/pipeline?source=${encodeURIComponent("Phone call")}&saved=${longView.body.id}`); await p.locator("[data-views-open]", { hasText: LONG }).waitFor({ timeout: 30_000 }); await words(p);
  await noSideways("PF-22s an 80-character view applied on the Board (375 px)", p);
  await p.context().close();
}
for (const w of [375, 1024]) {
  const p = await pageAs(tok.O, w);
  await openList(p); await openMenu(p);
  await noSideways(`PF-22s Pipeline List with the Views menu open (${w} px)`, p); await axe(`PF-22s Views menu (${w} px)`, p); await shot(p, `pf22s-menu-${w}`);
  await p.context().close();
}
await noSideways("PF-22s Pipeline List (1440 px)", officer);
ok("PF-22s: no page error in the browser", errors.length === 0, errors);
await browser.close(); await db.$disconnect();
process.exit(summary() ? 1 : 0);
