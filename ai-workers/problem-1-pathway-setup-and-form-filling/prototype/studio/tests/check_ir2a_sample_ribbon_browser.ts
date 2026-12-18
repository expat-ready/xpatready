// IR-2a (Lead 44 on #5580; second track; investor-ready audit #5503 §1 screens 3-10, §2 finding 3): one "Sample data"
// ribbon per page in place of the "(Sample)" suffix the screens added to values. In a real browser at 1440 px, walks the
// audit's story by screens as the Sample firm's Owner: 3 Home and Plan and billing, 4 Pipeline and Leads, 5 a prospect,
// 6 its retainer (sent), 7 the client's signing link (no staff session), 8 the family case, 9 its questionnaire, 10 the
// case's forms and submission (the case page). Each page: exactly one ribbon, visible, with its words; none of the
// suffixes this row took out of the screens' code is on the page; axe-core (WCAG 2.2 AA) on the ribbon. A source scan backs
// the suffixes shown only on hover or on a decided case. Names held in the sample files keep their own "(Sample)" until
// IR-2b (not checked here). The family case: SAMPLE-VV-FAMILY-1 when the copy has it, else Demo › Load the finished story
// (about 3 minutes). IR-1c: with `?recording=off` the ribbon still shows once (recording on hides it: check_ir1). Sample values; live AI off, US$0, no model call, no vendor call, no live mail (the fake signing
// adapter and the demo inbox, as tests/check_fo6cs_signing_page_browser.ts).
//   zsh studio/tools/isolated.sh screens_ir2a 4581 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir2a_sample_ribbon_browser.ts 4581 xr_studio_screens_ir2a
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { SAMPLE_RIBBON } from "../web/src/components/sample-ribbon-words.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, WEB = join(import.meta.dirname, "..", "web", "src");
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/([0-9a-f]{32}\.[A-Za-z0-9_-]{43})/;
/** The suffixes this row took out of the screens' code (billing-page.tsx, case-decision.tsx, findings.tsx, team.tsx). */
const GONE = [/applicable taxes \(Sample\)/, /\(Sample\) · decided/, /Rule \(Sample\):/, /\?\.toUpperCase\(\)\} \(Sample\)|category [A-Z_]+ \(Sample\)\./];

// ------------------------------------------------------------------------------------------------ source scan
const strip = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const src = ["modules/platform/saas/billing-page.tsx", "runtime/case-decision.tsx", "runtime/findings.tsx", "runtime/team.tsx"].map((f) => strip(readFileSync(join(WEB, f), "utf8"))).join("\n");
ok("IR-2a pass (source): billing, case decision, findings and the case team add no \"(Sample)\" suffix any more", GONE.every((r) => !r.test(src)), GONE.filter((r) => r.test(src)).map(String));
ok("IR-2a fail (source): the scan finds a suffix when it is there", GONE[0].test("plus applicable taxes (Sample).") && GONE[1].test("Refused (Sample) · decided"));
const main = strip(readFileSync(join(WEB, "main.tsx"), "utf8"));
ok("IR-2a pass (source): the ribbon is mounted once, at the root (main.tsx)", (main.match(/<SampleRibbon \/>/g) ?? []).length === 1);

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
await db.$disconnect();
const firmA = sql(`select id from platform_firm where key = 'sample-firm'`);
const [ownerId, ownerEmail] = sql(`select id || '|' || email from platform_staff where actor_id = 'user-R'`).split("|");
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!firmA || !session.token || fo.failed.length) { console.error("STOP  setup: the Sample firms or the local sign-in are missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const tok = session.token;
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
async function staff(method: string, path: string, body?: unknown, form?: FormData): Promise<Ans> {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${tok}`, ...(form ? {} : { "content-type": "application/json" }) }, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* not JSON */ } return { status: r.status, body: b, text };
}
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: { body: string }[] }).messages ?? [];

// Screens 4-7: a lead, an engaged prospect with a cleared conflict check (stand-ins by SQL, as check_fo6cs), a retainer
// from an uploaded template, a real Send and the client's emailed link.
const email = `ir2a.${run}@example.com`;
const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Ribbon${run}', 'Sample', '${email}', 'test', now()) returning id`);
sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${pid}', 'MANUAL', 'WEBSITE', '${ownerId}', 'ENGAGED', now(), 'test', 'test', now()) returning id`);
const prId = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
  select gen_random_uuid(), '${firmA}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firmA}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${ownerId}', 'test', now() from fo_lead l where l.person_id = '${pid}' returning id`);
sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'test' from fo_prospect where id = '${prId}' returning id`);
sql(`insert into fo_conflict_check (id, firm_id, party_kind, person_id, prospect_id, searched_name, searched_email, matches, result, checked_by) values (gen_random_uuid(), '${firmA}', 'PERSON', '${pid}', '${prId}', 'Ribbon${run} Sample', '${email}', '[]', 'NO_CONFLICT', '${ownerId}') returning id`);
const form = new FormData();
form.set("name", `IR-2a retainer ${run} (Sample)`);
form.set("file", new Blob([new Uint8Array(buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"])).buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "ir2a.docx");
sql(`update fo_retainer_template set active = false where firm_id = '${firmA}'`);
const tpl = await staff("POST", "/front-office/retainer-templates", undefined, form);
const draft = await staff("POST", `/front-office/prospects/${prId}/retainers`, { templateId: tpl.body?.id, fees: [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }] });
const send = draft.body?.id ? await staff("POST", `/front-office/retainers/${draft.body.id}/send`, { expectedVersion: 1 }) : draft;
let token = "";
await until(async () => { token = (await inbox(email)).map((m) => m.body.match(SIGN_LINK)?.[1]).find(Boolean) ?? ""; return !!token; }, 15_000);
ok("IR-2a setup: a prospect, its retainer sent and the client's signing link (FO-5, FO-6)", !!draft.body?.id && send.status < 300 && !!token, { tpl: tpl.status, draft: draft.text.slice(0, 160), send: send.status });

// Screens 8-10: the audit's family case (the finished story).
const caseOf = () => sql(`select coalesce((select id::text from runtime_case where reference = 'SAMPLE-VV-FAMILY-1' limit 1), '')`);
let caseId = caseOf();
if (!caseId) {
  const hdr = { "content-type": "application/json", "x-actor": "user-A" };
  const started = await fetch(`${BASE}/api/demo/checkpoints/finished-story`, { method: "POST", headers: hdr, body: JSON.stringify({ confirm: "RESET" }) });
  let state = "";
  await until(async () => { state = ((await (await fetch(`${BASE}/api/demo/status`, { headers: hdr })).json()) as { story?: { state?: string } }).story?.state ?? ""; return state === "done" || state === "failed"; }, 420_000);
  ok("IR-2a setup: Demo › Load the finished story", started.status === 202 && state === "done", { status: started.status, state });
  caseId = caseOf();
}
ok("IR-2a setup: the family case SAMPLE-VV-FAMILY-1 exists", !!caseId);

// ------------------------------------------------------------------------------------------------ the walk
const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const newPage = async (staffSession: boolean): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  if (staffSession) await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  return p;
};
const firm = await newPage(true), client_ = await newPage(false);
const SCREENS: { n: string; page: Page; path: string; ready: RegExp }[] = [
  { n: "3 Home", page: firm, path: "/home", ready: /./ },
  { n: "3 Plan and billing", page: firm, path: "/settings/billing", ready: /plus tax\./ },   // copy batch C-2, row 41: the lead line's words
  { n: "4 Pipeline", page: firm, path: "/front-office/pipeline", ready: new RegExp(`Ribbon${run}`) },
  { n: "4 Leads", page: firm, path: "/front-office/leads", ready: /./ },
  { n: "5 Prospect", page: firm, path: `/front-office/prospects/${prId}`, ready: new RegExp(`Ribbon${run}`) },
  { n: "6 Retainer, sent", page: firm, path: `/front-office/retainers/${draft.body?.id}`, ready: /./ },
  { n: "7 Client signs by one link", page: client_, path: `/sign/${token}`, ready: /./ },
  { n: "8 and 10 Case, forms and submission", page: firm, path: `/cases/${caseId}`, ready: /SAMPLE-VV-FAMILY-1/ },
  { n: "9 Questionnaire", page: firm, path: `/cases/${caseId}/questionnaire`, ready: /./ },
];
let ribbonAxe = false;
for (const s of SCREENS) {
  await s.page.goto(`${BASE}${s.path}`);
  await s.page.waitForLoadState("networkidle");
  // review Nit 3: the ribbon sits at the root, so a page that never loads would still show it: a page that does not reach
  // its ready text fails here.
  const ready = await s.page.waitForFunction(([src, ribbon]) => new RegExp(src).test(document.body.innerText.split(ribbon).join("")) && document.body.innerText.length > ribbon.length + 40, [s.ready.source, SAMPLE_RIBBON] as const, { timeout: 20_000 }).then(() => true, () => false);
  ok(`IR-2a setup, screen ${s.n}: the page loaded (its own words, not only the ribbon)`, ready, { url: s.page.url() });
  const ribbon = s.page.locator("[data-sample-ribbon]");
  const count = await ribbon.count(), visible = count === 1 && await ribbon.isVisible(), words = count === 1 ? (await ribbon.innerText()).replace(/\s+/g, " ").trim() : "";
  const text = await s.page.evaluate(() => document.body.innerText), html = await s.page.content();
  const left = GONE.filter((r) => r.test(text) || r.test(html)).map(String);
  ok(`IR-2a pass, screen ${s.n} (${s.path.replace(/[0-9a-f]{32}\.[\w-]{43}/, "<token>")}): exactly one Sample data ribbon, visible, with its words`, visible && words === `Sample data · ${SAMPLE_RIBBON}`, { count, words, url: s.page.url() });
  // Lead 46 on #5613: Plan and billing dropped "(Sample)" from its price line, so the ribbon on that page must say the
  // prices are made up (plan prices are Sample, AGENTS rule 4, P-170).
  if (s.path === "/settings/billing") ok("IR-2a pass (Lead 46): on Plan and billing the ribbon says the prices are made up", /\bprices\b[^.]*\bmade up\b/.test(words) && /plus tax\./.test(text), { words });
  ok(`IR-2a pass, screen ${s.n}: none of the removed "(Sample)" suffixes is on the page`, left.length === 0, left);
  if (!ribbonAxe && visible) {
    const axe = await new AxeBuilder({ page: s.page }).include("[data-sample-ribbon]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    ok("IR-2a pass: the ribbon has no axe-core (WCAG 2.2 AA) violation", axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
    ribbonAxe = true;
  }
}
// IR-1c (Lead 4): recording mode hides the ribbon only when on (check_ir1_recording_browser.ts has the on cases); with
// `?recording=off` named in the address, a firm page still shows it exactly once and the address loses the word.
await firm.goto(`${BASE}/home?recording=off`); await firm.waitForLoadState("networkidle");
const offRibbon = firm.locator("[data-sample-ribbon]");
const offCount = await offRibbon.count();
ok("IR-1c pass (recording off): with ?recording=off a firm page shows exactly one Sample data ribbon, visible", offCount === 1 && await offRibbon.isVisible() && !/recording=/.test(firm.url()), { count: offCount, url: firm.url() });
// review I2: panels pinned under the header below 1280 px (lifecycle/index.tsx, structure.tsx, library-item-actions.tsx)
// start at the header's real bottom, the ribbon on screen or scrolled away. The panel's own classes, read from the source,
// on the Studio's frame at 1024 px.
const PANEL = readFileSync(join(WEB, "components", "lifecycle", "index.tsx"), "utf8").match(/<aside aria-label=\{title\} className="([^"]+)"/)?.[1] ?? "";
ok("IR-2a pass (source): every panel pinned under the header starts at the ribbon's variable, never a bare top-14", ["components/lifecycle/index.tsx", "pages/structure.tsx", "pages/library-item-actions.tsx"].every((f) => { const t = readFileSync(join(WEB, f), "utf8"); return !/fixed bottom-4 right-0 top-14 /.test(t) && /top-\[calc\(3\.5rem\+var\(--sample-ribbon-h,0px\)\)\]/.test(t); }) && PANEL.includes("--sample-ribbon-h"));
await firm.setViewportSize({ width: 1024, height: 768 });
await firm.goto(`${BASE}/content`); await firm.waitForLoadState("networkidle");
await firm.evaluate(() => { const d = document.createElement("div"); d.style.height = "3000px"; (document.querySelector("main") ?? document.body).append(d); });   // room to scroll, inside the frame that holds the sticky header
const gap = async () => firm.evaluate((cls) => {
  const a = document.createElement("aside"); a.className = cls; a.setAttribute("data-ir2a-probe", ""); document.body.append(a);
  const top = a.getBoundingClientRect().top, head = document.querySelector("header")!.getBoundingClientRect().bottom; a.remove();
  return { top: Math.round(top), head: Math.round(head) };
}, PANEL);
const atTop = await gap();
await firm.evaluate(() => window.scrollTo(0, 400)); await firm.waitForTimeout(200);
const scrolled = await gap();
ok("IR-2a pass (review I2): at 1024 px a pinned panel starts at the header's bottom, never over it, with the ribbon on screen and scrolled away", Math.abs(atTop.top - atTop.head) <= 1 && Math.abs(scrolled.top - scrolled.head) <= 1, { atTop, scrolled });
ok("IR-2a fail: a page with two ribbons is counted as two (the count is not a presence test)", await firm.evaluate(() => { const d = document.querySelector("[data-sample-ribbon]")!; d.after(d.cloneNode(true)); return document.querySelectorAll("[data-sample-ribbon]").length; }) === 2);
ok("IR-2a pass: no page error on the walk", errors.length === 0, errors.slice(0, 5));
await browser.close();
process.exit(summary() ? 1 : 0);
