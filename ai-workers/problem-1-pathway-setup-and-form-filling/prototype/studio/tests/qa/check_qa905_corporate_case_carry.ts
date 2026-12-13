// QA-905 (qa capability R1.98, 6 Dec, main bf5a63b105; re-written 7 Dec for FO-98c, #5592): R1.98 clause 2 as narrowed by
// P-916, "employer and contacts carry onto the case". Run right after tests/journeys/j_98.ts on the same isolated copy (it
// reads the newest won COMPANY client j_98 made; j_98 W6 opens its case through the "Open a case?" card). Independent of W6's
// own path: as the Owner, a fresh page on the client, by screens only: the client page names the company and every live
// contact with a role (C2), lists the case opened from it and its link opens the case (C3), and the case page's Client line
// names the company as employer with all its contacts (C4); underneath, the principal applicant is a person, never the
// company (C5). Failed 1/4 on bf5a63b105 (no contacts, no case could open). Sample rows only; US$0, no model call. From prototype/:
//   zsh studio/tools/isolated.sh qa905 4479 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa905 4479 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_98.ts qa905 4479 && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa905_corporate_case_carry.ts 4479 xr_studio_qa905
import { chromium } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4479), DB = process.argv[3] ?? "xr_studio_qa905", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK)$/.test(l)) ?? "";
const id = sql(`select id from case_client where display_kind = 'COMPANY' and prospect_id is not null order by created_at desc limit 1`);
const company = sql(`select display_name from case_client where id = '${id}'`);
const contacts = sql(`select string_agg(given_names, '|') from fo_person where id in (select person_id from fo_company_contact c join case_client k on k.fo_company_id = c.company_id where k.id = '${id}' and c.valid_to is null)`).split("|").filter(Boolean);
const caseNo = sql(`select coalesce((select case_number from runtime_case where client_id = '${id}' order by created_at limit 1), '')`);
ok("QA-905 C1 setup: j_98 left a won COMPANY client with contacts on file and a case opened from it (W6)", !!id && contacts.length >= 2 && !!caseNo, { id, contacts, caseNo });
const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
const si = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
const tok = ((await si.json()) as { token?: string }).token;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const ctx = await browser.newContext({ viewport: { width: Number(process.env.WIDTH ?? 1440), height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/clients/${id}`);
  await p.locator(`[data-client-case]`).first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  const text = (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ");
  // Contacts read from the Contacts section only (the "Open a case?" card's principal list also names contacts).
  const sect = (await p.locator("[data-client-contacts]").innerText().catch(() => "")).replace(/\s+/g, " ");
  const shown = contacts.filter((n) => sect.includes(n));
  ok("QA-905 C2 (P-916 clause 2): the won company's client page names the company and, in its Contacts section, all its contacts with roles",
    text.includes(company) && shown.length === contacts.length && sect.includes("Primary contact"), { company, contacts, shown, contacts_section: sect.slice(0, 400) });
  const link = p.locator(`[data-client-case="${caseNo}"]`);
  const listed = (await link.count()) > 0;
  if (listed) { await link.click(); await p.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 15_000 }).catch(() => undefined); }
  ok("QA-905 C3 (P-916 clause 2): the client page lists the case opened from the won company, and its link opens the case", listed && /\/cases\//.test(p.url()), { caseNo, listed, url: p.url() });
  await p.locator("[data-case-client-line]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const line = ((await p.locator("[data-case-client-line]").textContent().catch(() => "")) ?? "").replace(/\s+/g, " ");
  ok("QA-905 C4 (P-916 clause 2): the case page names the company as employer and all its contacts", line.includes(`${company} (employer)`) && contacts.every((n) => line.includes(n)), line.slice(0, 300));
  const caseId = p.url().match(/\/cases\/([0-9a-f-]{36})/)?.[1] ?? "";
  const principal = caseId ? sql(`select coalesce((select s.label from answer_subject s join case_participant cp on cp.subject_id = s.id where cp.case_id = '${caseId}' and cp.role = 'principal'), '')`) : "";
  ok("QA-905 C5 (underneath): the case's principal applicant is one of the company's contacts, never the company", !!principal && principal !== company && contacts.some((n) => principal.startsWith(n)), principal);
  await ctx.close();
} finally { await browser.close().catch(() => undefined); }
process.exit(summary() ? 1 : 0);
