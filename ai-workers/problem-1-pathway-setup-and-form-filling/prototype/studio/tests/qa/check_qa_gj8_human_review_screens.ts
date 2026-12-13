// qa milestone golden journeys, GJ re-walk batch 2 (13 Dec): GJ8's step "human review of an automated result", walked by
// SCREENS as our console's Platform Owner (HUMAN-REVIEW-1, #6767; QA-1073), on an isolated copy (never :4400), live AI off,
// US$0. check_pf21b_human_review proves the API; this proves what a person sees:
//   h1 Data requests to us › Log a request › Type Human review, sent empty: the two review fields say what is missing,
//      on the field, and nothing is written;
//   h2 logged with a result kind and a reference: its own page opens (Pending, To review); back on the list it reads
//      "Human review", Pending; one row underneath with both fields;
//   h3 its page: Start work; Mark completed with no outcome is refused in words and stays In progress; then Changed with
//      "What was done": the page shows To review, Outcome Changed, What was done; the row reads COMPLETED, CHANGED;
//   h4 no erasure started (a Human review is never a deletion); at 1024 and 1440 px the request page renders with no
//      sideways scroll and axe 0 serious; no page error;
//   h5 the walk ends at the next capability's first step (R1.86): the console's Breaches page offers "Record a breach".
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_hr 4474 start --ttl 30 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_hr 4474 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj8_human_review_screens.ts qa_hr 4474
import "reflect-metadata";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "qa_hr", Number(process.argv[3] ?? 4474)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const ref = `Case QA-${run} eligibility score`;
const ourEmail = `qa.hr.${run}@expatready.example`;
// PF-4s has no invite: one Sample Platform Owner written by SQL (a stand-in, said, as j_85 and j_86 do).
rawSql(`with s as (insert into plat_system_staff (id, email, display_name, status) values (gen_random_uuid(), '${ourEmail}', 'Sample Platform Owner', 'ACTIVE') returning id) insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s`);
const count = () => Number(sql(`select count(*) from plat_data_request where review_subject_ref = '${ref}'`) || "0");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
const p: Page = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
const shot = (n: string) => p.screenshot({ path: join(SHOTS, `qa-gj8-hr-${n}.png`), fullPage: true }).catch(() => undefined);
const settle = async () => { await p.waitForLoadState("networkidle").catch(() => undefined); await p.waitForTimeout(600); };
const body = async () => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const consoleGoto = async (path: string) => {
  await p.goto(`${BASE}${path}`); await settle();
  const email = p.getByLabel("Work email");
  if (await email.count() && !(await p.getByLabel("Firm key").count())) { await email.fill(ourEmail); await p.getByRole("button", { name: "Sign in", exact: true }).click(); await settle(); }
};

try {
  // h1: sent empty
  await consoleGoto("/system/privacy/requests");
  await p.getByRole("button", { name: "Log a request" }).click(); await settle();
  await p.locator('[data-field="type"]').selectOption("HUMAN_REVIEW");
  await p.locator('[data-field="requester"]').fill(`Requester ${run}`);
  await p.locator('[data-field="requesterEmail"]').fill(`qa.hr.req.${run}@example.com`);
  await p.locator("[data-log-send]").click(); await settle();
  const w1 = await body();
  await shot("h1-empty");
  ok("h1 fail: a Human review sent with no result kind and no reference names both on their fields, nothing written",
    w1.includes("Choose what is to be reviewed") && w1.includes("Give a reference to the result") && count() === 0, w1.slice(0, 300));

  // h2: logged
  await p.locator('[data-field="reviewKind"]').selectOption("ASSESSMENT_RESULT");
  await p.locator('[data-field="reviewRef"]').fill(ref);
  await p.locator("[data-log-send]").click(); await settle();
  await shot("h2-logged");
  const row = rawSql(`select id, type, status, review_subject_kind, review_subject_ref from plat_data_request where review_subject_ref = '${ref}'`).split("\n")[0].split("|").map((x) => x.trim());
  const w2 = await body();
  ok("h2 pass: Log the request opens its own page: \"Human review request from …\", Pending, To review with the kind and the reference",
    w2.includes(`Human review request from Requester ${run}`) && /Pending/.test(w2) && w2.includes("To review") && w2.includes("An assessment's result or score") && w2.includes(ref), w2.slice(0, 400));
  await p.getByRole("link", { name: "Data requests to us" }).first().click(); await settle();
  const listed = await p.getByRole("row").filter({ hasText: `Requester ${run}` }).innerText().catch(() => "");
  ok("h2 pass: logged once, listed as Human review, Pending; the row holds the kind and the reference",
    count() === 1 && /Human review/.test(listed) && /Pending/i.test(listed) && row[1] === "HUMAN_REVIEW" && row[2] === "PENDING" && row[3] === "ASSESSMENT_RESULT", { listed, row });
  await shot("h2-listed");
  await p.getByRole("link", { name: `Requester ${run}` }).click(); await settle();
  await p.getByRole("button", { name: "Start work" }).click(); await settle();
  await p.locator("[data-move-send]").click(); await settle();
  await p.getByRole("button", { name: "Mark completed" }).click(); await settle();
  await p.locator("[data-move-send]").click(); await settle();
  const w3a = await body();
  await shot("h3-no-outcome");
  ok("h3 fail: Mark completed with no outcome says to choose Kept or Changed, and the request stays In progress",
    /kept or changed/i.test(w3a) && sql(`select status from plat_data_request where review_subject_ref = '${ref}'`) === "IN_PROGRESS", w3a.slice(0, 300));
  await p.getByLabel("Outcome of the review").selectOption("CHANGED");
  await p.getByLabel("What was done").fill("Score re-checked by a person; corrected on the case.");
  await p.locator("[data-move-send]").click(); await settle();
  const w3 = await body();
  await shot("h3-completed");
  const done = rawSql(`select status, review_outcome, actions_taken is not null from plat_data_request where review_subject_ref = '${ref}'`).split("\n")[0].split("|").map((x) => x.trim());
  ok("h3 pass: the page shows To review, Outcome Changed and What was done; the row reads COMPLETED, CHANGED",
    w3.includes("To review") && w3.includes(ref) && /Outcome Changed/.test(w3) && w3.includes("Score re-checked by a person") && done[0] === "COMPLETED" && done[1] === "CHANGED", { done, w3: w3.slice(0, 400) });

  // h4: no erasure; sizes and axe
  const erasure = sql(`select coalesce(erase_on::text, 'none') || ' ' || (select count(*) from plat_data_request_erasure_mark m join plat_data_request r on r.id = m.request_id where r.review_subject_ref = '${ref}') from plat_data_request where review_subject_ref = '${ref}'`);
  ok("h4 pass: a completed Human review starts no erasure (no erase date, no erasure mark)", erasure === "none 0", erasure);
  for (const width of [1024, 1440]) {
    await p.setViewportSize({ width, height: 900 }); await p.reload(); await settle();
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const serious = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length})`);
    const shown = (await body()).includes(ref);
    ok(`h4 pass: the request page at ${width} px renders the review, no sideways scroll, axe 0 serious`, shown && wide <= 1 && serious.length === 0, { shown, wide, serious });
  }

  // h5: the next capability's first step
  await consoleGoto("/system/privacy/breaches");
  ok("h5 pass: the walk ends at R1.86's first step: the Breaches page offers \"Record a breach\"", (await p.getByRole("button", { name: /record a breach/i }).count()) > 0);
  await shot("h5-breaches");
  ok("no page error during the walk", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  ok("the walk ran to its end", false, String(e).slice(0, 500));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
