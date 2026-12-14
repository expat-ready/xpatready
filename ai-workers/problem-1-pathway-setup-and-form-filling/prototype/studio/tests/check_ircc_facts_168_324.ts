// IRCC-FACTS-168-324 (R1.80; P-1028, P-170, P-797): two immigration facts settled from IRCC's own sources, cited with
// page, quote and date. Sources are the copies saved in official-sources/ircc (canada.ca is not reachable from a cloud
// lane; each copy's URL, download time and SHA-256 are in its manifest).
//   QA-168: IMM 5484 (05-2026), Document checklist for a temporary resident visa, page 1 (official-sources/ircc/
//     checklists/imm5484e.pdf, downloaded 2026-10-19): "Minors travelling alone or with one parent must provide custody
//     documents or a letter of authorization from the other non accompanying parent or a letter of authorization signed
//     by both parents or legal guardians." So a child travelling with both parents gets no "Custody documents" line,
//     whatever the custody; alone or with one parent, sole or shared custody still gets it.
//   QA-324: one filing names the place it goes one way. The Visitor visa's own line reads "Filed through APR Portal"
//     (its pinned release's IRCC account, P-137); the answer sheet and the case's Online line said "the IRCC account"
//     beside it. They now name the same account: "the APR Portal". Which official name the account carries is the
//     combination's set-up (Sample, Unconfirmed: expert), not this row's: see the PR body.
// On the configured checkpoint (P-322), synthetic people, US$0, live AI off:
//   R1 (API)    the child's custody line follows IMM 5484 p. 1 (fails on main: both parents + shared custody has it).
//   R2 (API)    Prepare's portal_name is the account its own portal_words names (fails on main: no portal_name).
//   R3 (screen, 1440 px) the IMM 5257 answer sheet says "Type these answers into the APR Portal" and never "the IRCC
//               account"; the case's Online line, where shown, the same (fails on main: "the IRCC account").
//   zsh studio/tools/isolated.sh evidence_facts 4471 start && tsx studio/tests/check_ircc_facts_168_324.ts 4471 xr_studio_evidence_facts
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { ACCOUNT_WORDS, CHANNEL_MEANS, channelMeans, placeOf } from "../contracts/forms.ts";
import { draftNote, type FormDiff } from "../engine/runtime/release-update.ts";
import { AUTHOR, CLIENT, FAMILY, OFFICER, PORT, answer, call, generateCopy, main, needVisitorVisa, ok, openCase, prepare, sql } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IRCC-FACTS-168-324", "screenshots"); mkdirSync(SHOTS, { recursive: true });
type Line = { label: string; quote?: string | null };
type Checklist = { people: { subject: string; lines: Line[] }[] };
type Prep = { portal: string | null; portal_name?: string | null; portal_words: string | null; items: { id: string; kind: string; form?: string; channel?: string; subject: string }[] };
const CUSTODY = /custody documents/i;
const IMM5484 = "Minors travelling alone or with one parent must provide custody documents";

await main("IRCC-FACTS-168-324", "custody documents follow IMM 5484 p. 1 (QA-168); one filing, one name for where it goes (QA-324)", async () => {
  const released = () => sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single' and r.status='RELEASED'`) !== "0";
  if (!released()) {
    await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
    const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    ok("setup: Demo › Load the configured checkpoint", l.status === 201 || l.status === 200, l.status);
  }
  const vv = needVisitorVisa();
  const c = await openCase(vv, FAMILY);
  const K1 = c.subjects["Sample Child A1"];
  await answer(c.id, c.caseSubject, "case.application_date", new Date().toISOString().slice(0, 10), OFFICER);
  const lines = async () => ((await call("GET", `/runtime/cases/${c.id}/checklist`, undefined, OFFICER)).body as Checklist | null)?.people.find((x) => x.subject === K1)?.lines ?? [];
  const set = async (travels: string, custody: string) => {
    await answer(c.id, K1, "person.travels_with", travels, CLIENT); await answer(c.id, K1, "person.custody", custody, CLIENT); // the principal answers for a minor (P-78)
    return lines();
  };

  // R1 (QA-168)
  const both = { shared: await set("both_parents", "shared"), sole: await set("both_parents", "sole") };
  ok("R1-1 fail (QA-168, IMM 5484 p. 1): a child travelling with both parents gets no custody documents line, shared or sole custody (fail on main)",
    both.shared.length > 0 && !both.shared.some((x) => CUSTODY.test(x.label)) && !both.sole.some((x) => CUSTODY.test(x.label)), { shared: both.shared.map((x) => x.label), sole: both.sole.map((x) => x.label) });
  const one = await set("one_parent", "shared"), alone = await set("alone", "sole");
  const line = one.find((x) => CUSTODY.test(x.label));
  ok("R1-2 pass (QA-168, IMM 5484 p. 1): with one parent (shared custody) or alone (sole custody), the custody documents line is asked, quoting IMM 5484 page 1",
    !!line && alone.some((x) => CUSTODY.test(x.label)) && (line.quote ?? "").includes(IMM5484) && /IMM 5484 \(05-2026\)[^"]*page 1/.test(line.quote ?? ""), { one: one.map((x) => x.label), alone: alone.map((x) => x.label), quote: line?.quote });
  const adopted = await set("alone", "adopted"); // review Nit 5: alone, so "no custody documents" is decided by the custody answer
  ok("R1-3 pass: the adoption or guardianship papers line is unchanged (alone, adopted: the papers are asked, no custody documents)", adopted.some((x) => /adoption or guardianship/i.test(x.label)) && !adopted.some((x) => CUSTODY.test(x.label)), adopted.map((x) => x.label));

  // R2 (QA-324)
  const p = (await prepare(c.id, c.officer)).p as unknown as Prep | null;
  const name = p?.portal ? placeOf(p.portal) : null;
  ok("R2-1 pass (QA-324, API): Prepare names where the filing goes once: portal_name is the account its own line names (\"the APR Portal\" beside \"Filed through APR Portal\"; fail on main: none)",
    p?.portal === "APR_PORTAL" && p.portal_name === "the APR Portal" && name === p.portal_name && (p.portal_words ?? "").startsWith(`Filed through ${ACCOUNT_WORDS.APR_PORTAL}:`), { portal: p?.portal, portal_name: p?.portal_name, portal_words: p?.portal_words });

  // Review Important 1: a release move's notes name the same place (engine/runtime/release-update.ts, both callers pass
  // the release's account through placeOf); and the channel words for one filing (the Change channel dialog).
  const diff = { form: "IMM 5257", kinds: ["channel"], before: "PDF upload", after: "Online" } as unknown as FormDiff;
  const note = draftNote(diff, { from: "Released version 1", to: "Released version 2", place: placeOf("APR_PORTAL") }) ?? "";
  ok("R2-2 fail (QA-324, engine): a move to Online says the copy is \"typed into the APR Portal from the answer sheet\" for an APR Portal release (fail on main: \"the IRCC account\")",
    note.includes("typed into the APR Portal from the answer sheet") && !/IRCC account/.test(note), note);
  ok("R2-3 pass (QA-324): the channel words for an APR Portal filing name it (\"Typed into the APR Portal's own screens\", \"The APR Portal asks these questions itself\"); with no account they keep the generic words",
    channelMeans("ONLINE", "APR_PORTAL") === "Typed into the APR Portal's own screens from the answer sheet" && channelMeans("NOT_NEEDED", "APR_PORTAL").startsWith("The APR Portal asks these questions itself")
      && channelMeans("ONLINE", null) === CHANNEL_MEANS.ONLINE && channelMeans("ONLINE", "PAPER") === CHANNEL_MEANS.ONLINE, [channelMeans("ONLINE", "APR_PORTAL"), channelMeans("NOT_NEEDED", "APR_PORTAL")]);

  // R3 (QA-324, screen at 1440 px, as the case officer)
  const sheet = (p?.items ?? []).find((i) => i.kind === "form" && i.channel === "ONLINE");
  ok("setup: the Visitor visa case has a form filed Online (it has an answer sheet)", !!sheet, p?.items.map((i) => [i.form, i.channel]));
  if (!sheet) return;
  // Review Important 3: the lock refusal for a copy of an Online form names the same place (api/src/fill-case.ts).
  const copy = await generateCopy(c.id, sheet.form!, sheet.subject);
  const lock = copy ? await call("POST", `/runtime/form-copies/${copy}/lock`, { kind: "filed" }, c.officer) : null;
  const said = String(lock?.body?.detail ?? lock?.body?.message ?? "");
  ok("R2-4 fail (QA-324, API): locking a copy of the Online IMM 5257 is refused 409 with \"Type the answers into the APR Portal from the answer sheet.\" (fail on main: \"the IRCC account\")",
    lock?.status === 409 && said.includes("Type the answers into the APR Portal from the answer sheet.") && !/IRCC account/.test(said), { copy, status: lock?.status, said });
  const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), c.officer);
    const settle = async () => { await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 30_000 }); await page.waitForTimeout(300); };
    await page.goto(`${BASE}/cases/${c.id}/sheet/${sheet.id}`);
    const portalLine = page.locator("[data-answer-sheet] [data-portal]");
    await portalLine.waitFor({ timeout: 30_000 }); await settle();
    const head = await page.locator("[data-answer-sheet] > header").first().innerText();
    await page.screenshot({ path: join(SHOTS, "01-sheet-one-name-1440.png") });
    ok("R3-1 fail (QA-324, screen): the answer sheet says \"Type these answers into the APR Portal\" beside \"Filed through APR Portal\", never \"the IRCC account\" (fail on main)",
      head.includes("Type these answers into the APR Portal, section by section. Copy gives each answer as the APR Portal takes it.") && head.includes("Filed through APR Portal") && !/IRCC account/.test(head), head.slice(0, 400));
    await page.goto(`${BASE}/cases/${c.id}`);
    // Review Important 2: wait for the row (a missing row fails loudly), then for its words.
    const online = page.locator(`[data-online-form="${sheet.form}"]`).first();
    await online.waitFor({ timeout: 30_000 }); await settle();
    await page.waitForFunction((f) => /types it into the (APR Portal|IRCC account)/.test(document.querySelector(`[data-online-form="${f}"]`)?.textContent ?? ""), sheet.form, { timeout: 30_000 });
    const row = (await online.innerText()).replace(/\s+/g, " ");
    await online.scrollIntoViewIfNeeded(); await page.screenshot({ path: join(SHOTS, "02-case-online-line-1440.png") });
    ok("R3-2 fail (QA-324, screen): the case's Online line says the officer types it into the APR Portal, not \"the IRCC account\" (fail on main)", /types it into the APR Portal from its answer sheet/.test(row) && !/IRCC account/.test(row), row.slice(0, 300));
    // Review Important 1: the Change channel dialog of the same filing, beside "Filed through APR Portal".
    const change = page.locator("[data-item-channels]").getByRole("button", { name: new RegExp(`^Change channel: ${sheet.form} for `) }).first();
    await change.waitFor({ timeout: 30_000 }); await change.click();
    const dialog = page.getByRole("dialog"); await dialog.waitFor({ timeout: 10_000 });
    const opt = (await dialog.locator('[data-option="ONLINE"]').innerText()).replace(/\s+/g, " ");
    await page.screenshot({ path: join(SHOTS, "03-change-channel-1440.png") });
    ok("R3-3 fail (QA-324, screen): the Change channel dialog says Online is \"Typed into the APR Portal's own screens from the answer sheet\" (fail on main: \"the IRCC account's\")", opt.includes("Typed into the APR Portal's own screens from the answer sheet") && !/IRCC account/.test(opt), opt);
    await page.keyboard.press("Escape");
    await ctx.close();
  } finally { await b.close(); }
});
