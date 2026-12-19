// C8.3 Representative review by screens (B144; concept screens/B144/concept.md r2 §4, §5, §6 item 16; P-412): a person's
// walk at 1440 px. The case officer sees "Send for review" and each filing's review on Ready to file, and reads the
// Review page without buttons; the representative of record opens round 2 (the changed form, before → after, who typed
// it), ticks the checklist and reaches Approve by keyboard, is asked the one confirmation for unticked items, cannot send
// back without a reason, meets "Changed while you were reading" when a fact changes meanwhile, reloads and approves;
// then, on round 1, sees only the form a later change withdrew and re-approves it in one click (P-412 F1). Empty and
// loading states, a tooltip, 1024 px, axe (WCAG 2.2 AA). Screenshots go to the folder given (deviceScaleFactor 2).
// The data comes from tests/runtime/setup_c83_walk.ts (the product's own routes). No model call (US$0).
//   zsh studio/tools/isolated.sh b144w 4442 start && node studio/tests/check_c83_review_browser.cjs 4442 xr_studio_b144w [screenshot-dir]
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;

const STUDIO = path.resolve(__dirname, "..");
const PORT = Number(process.argv[2] ?? 4442), DB = process.argv[3] ?? "xr_studio_b144w", BASE = `http://localhost:${PORT}`, SHOTS = process.argv[4] ?? null;
const PSQL = process.env.PSQL || (fs.existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql");
const sql = (q) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const T = { timeout: 20000 };
let pass = 0, fail = 0;
const ok = (name, cond, detail) => { if (cond) { pass++; console.log(`PASS  ${name}`); } else { fail++; console.log(`FAIL  ${name}${detail === undefined ? "" : ` — ${JSON.stringify(detail).slice(0, 500)}`}`); } };
const call = async (method, p, body, actor = "user-O") => { const r = await fetch(`${BASE}/api${p}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
const tsx = (f) => spawnSync(path.join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", path.join(STUDIO, "api", "tsconfig.json"), path.join(STUDIO, f), String(PORT), DB], { encoding: "utf8", timeout: 900000, maxBuffer: 1 << 26 });

(async () => {
  if (sql("select count(*) from combination where combination_key='vv.single'") === "0") {
    const done = ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"].map((f) => `${f}: exit ${tsx(f).status}`);
    ok("setup: a fresh copy gets the released Visitor visa combination", sql("select count(*) from combination where combination_key='vv.single'") !== "0", done);
  }
  const s = tsx("tests/runtime/setup_c83_walk.ts");
  const d = JSON.parse(String(s.stdout).trim().split("\n").pop() || "{}");
  ok("setup: a case with round 1 (one filing approved, one sent back) and round 2 sent, through the product's routes", !!d.caseId && !!d.r1 && !!d.r2, { exit: s.status, err: String(s.stderr).slice(-400) });
  // IR-2b: the seeded staff carry realistic names, so "who typed it" is the officer's display name as stored, not a role word.
  const officerName = d.officer ? sql(`select s.display_name from platform_staff s join runtime_case c on c.firm_id = s.firm_id where s.actor_id = '${d.officer}' and c.id = '${d.caseId}'`) : "";
  ok("setup: the case officer has a display name (who typed the change)", officerName.length > 0, { officer: d.officer });
  const shotsDir = SHOTS ? path.resolve(SHOTS) : null;
  const browser = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shotsDir ? 2 : 1, reducedMotion: "reduce" });
  let actor = d.officer;
  await ctx.addInitScript((a) => { if (!localStorage.getItem("xr-actor")) localStorage.setItem("xr-actor", a); }, actor);
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const as = async (who) => { actor = who; await p.evaluate((a) => localStorage.setItem("xr-actor", a), who); };
  const shot = async (n, full = false) => { if (shotsDir) { fs.mkdirSync(shotsDir, { recursive: true }); await p.screenshot({ path: path.join(shotsDir, `${n}.png`), fullPage: full }); } };
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`axe (WCAG 2.2 AA): ${name}`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)); };
  try {
    // 1 The officer: Ready to file with "Send for review" and each filing's review
    await p.goto(`${BASE}/cases/${d.caseId}/forms`);
    const panel = p.locator("section[data-readiness]");
    await panel.locator("[data-send-for-review]").waitFor(T);
    await panel.evaluate((el) => el.scrollIntoView({ block: "start" }));
    ok("C8.3 walk 1 pass (P-412 F1): Ready to file shows \"Send for review\" and, per filing, its review status with \"Open the review\" (the approval a later change withdrew reads \"Approval withdrawn\")", (await panel.locator("[data-review-link=sent]").count()) === 1 && (await panel.locator("[data-review-link=approved]").count()) === 1 && /Approval withdrawn/.test(await panel.locator("[data-review-link=approved]").innerText()) && (await panel.getByRole("link", { name: "Open the review" }).count()) === 2);
    await shot("01-officer-ready-to-file");
    await panel.locator("[data-send-for-review]").click();
    const dlg = p.getByRole("dialog");
    await dlg.locator("[data-send-dialog]").waitFor(T);
    const dtext = await dlg.innerText();
    // The spouse's validated copy is out of date since the fact changed (a block), so it is not ticked by default (BR-1).
    ok("C8.3 walk 2 pass (BR-1): the dialog lists the filings: one already in an open round (not tickable, says why), one with an open block not ticked by default, its warnings counted; the one button names the count",
      /Send for review: the representative of record checks each form and approves it or sends it back\./.test(dtext) && /Already sent for review: open that review\./.test(dtext) && /Blocked: 1 block · \d+ open warnings/.test(dtext) && /Send 0 filings for review/.test(dtext) && await dlg.locator("[data-confirm-send]").isDisabled(), dtext);
    await shot("02-send-for-review-dialog");
    await p.keyboard.press("Escape");

    // 2 The officer reads round 2: no buttons, in the concept's words (F2)
    await p.goto(`${BASE}/cases/${d.caseId}/representative-review/${d.r2}`);
    await p.locator("[data-review-page]").waitFor(T);
    ok("C8.3 walk 3 pass (F2, §4 read-only): the case officer reads the review: \"Only the representative of record approves or sends back. You can read this review.\", no Approve or Send back",
      await p.locator("[data-read-only]").innerText() === "Only the representative of record approves or sends back. You can read this review." && (await p.locator("[data-approve], [data-send-back]").count()) === 0);
    await shot("03-officer-read-only");
    ok("C8.3 walk 3b pass (m1): the officer's look opened nothing (still Sent)", sql(`select status from review_round_filing where round_id='${d.r2}'`) === "sent");

    // 3 The representative opens round 2: the changed form, before → after, who typed it
    await as(d.rep);
    await p.reload();
    await p.locator("[data-review-footer]").waitFor(T);
    const changed = p.locator("[data-review-form][data-state=changed_since_review]");
    ok("C8.3 walk 4 pass (BR-3, BR-6): opening by the representative moves the filing to Under review; only the changed form reads \"Changed since review\"; the detail shows before → after and who typed it",
      sql(`select status || '|' || opened_by from review_round_filing where round_id='${d.r2}'`) === `under_review|${d.rep}` && (await changed.count()) === 1 && /VILLE/.test(await p.locator("[data-changes]").innerText()) && (await p.locator("[data-changes]").innerText()).includes(officerName));
    await shot("04-round-2-changed-since-review");
    await p.setViewportSize({ width: 1024, height: 800 });
    await shot("04b-round-2-at-1024");
    await axe("round 2, the representative (1024 px)");
    await p.setViewportSize({ width: 1440, height: 900 });

    // 4 Keyboard: tick a checklist item, reach Approve, the one confirmation for unticked items
    const first = p.locator("[data-checklist] input[type=checkbox]").first();
    await first.focus();
    await p.keyboard.press("Space");
    await p.waitForFunction(() => document.querySelector("[data-checklist] input[type=checkbox]")?.checked === true, null, T);
    await p.locator("[data-approve]").focus();
    await p.keyboard.press("Enter");
    const ad = p.locator("[data-approve-dialog]");
    await ad.waitFor(T);
    ok("C8.3 walk 5 pass (BR-4, keyboard): a checklist item ticked by keyboard (Space), Approve reached and pressed by keyboard; the dialog asks the one confirmation in the concept's words",
      sql(`select count(*) from review_check c join review_round_filing f on f.id=c.round_filing_id where f.round_id='${d.r2}' and c.ticked_by is not null`) === "1" && /checklist items are not ticked\. Approve anyway\? This is recorded\./.test(await ad.innerText()));
    await shot("05-approve-confirmation");
    await axe("the approve dialog");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => document.activeElement?.hasAttribute("data-approve"), null, T).catch(() => undefined);
    ok("C8.3 walk 5b pass (break m5, WCAG 2.4.3): Escape closes the dialog and gives the focus back to Approve", await p.evaluate(() => document.activeElement?.hasAttribute("data-approve")));

    // 5 Send back without a reason: the field says so
    await p.locator("[data-send-back]").click();
    const sb = p.locator("[data-send-back-dialog]");
    await sb.waitFor(T);
    await p.locator("[data-confirm-send-back]").click();
    await sb.getByText(/Say what should change, and on which form/).waitFor(T);
    ok("C8.3 walk 6 fail (BR-5): Send back with no reason is refused on the field, in words; nothing is recorded", sql(`select status from review_round_filing where round_id='${d.r2}'`) === "under_review" && (await sb.getByPlaceholder("What should change, and on which form?").count()) === 1);
    await shot("06-send-back-needs-a-reason");
    await p.getByRole("button", { name: "Cancel" }).click();

    // 6 A fact changes while the representative reads: 409, nothing stamped; Reload; then approve
    if (d.spare) await call("PUT", `/runtime/cases/${d.caseId}/answers/${d.spare.subject}/${d.spare.fact}`, { value: d.spare.value, expectedId: ((await call("GET", `/runtime/cases/${d.caseId}/questionnaire?mode=agent`)).body?.sections ?? []).flatMap((x) => x.questions).find((q) => q.subjectId === d.spare.subject && q.fact === d.spare.fact)?.answer?.id ?? null }, d.officer);
    await p.locator("[data-approve]").click();
    await p.locator("[data-confirm-approve]").click();
    await p.locator("[data-conflict]").waitFor(T);
    ok("C8.3 walk 7 fail (BR-4, M4, §4 conflict): a fact changed meanwhile → \"Changed while you were reading: reload. Nothing was stamped.\"; nothing stamped",
      !!d.spare && /Changed while you were reading: reload\. Nothing was stamped\./.test(await p.locator("[data-conflict]").innerText()) && sql(`select count(*) from review_round_form where round_id='${d.r2}' and stamped_at is not null`) === "0");
    await shot("07-conflict-reload");
    await p.locator("[data-conflict]").getByRole("button", { name: "Reload" }).click();
    await p.locator("[data-conflict]").waitFor({ state: "detached", ...T });
    await p.locator("[data-approve]").click();
    await p.locator("[data-confirm-approve]").click();
    await p.locator("[data-review-filing][data-status=approved]").waitFor(T);
    ok("C8.3 walk 8 pass (BR-4): after Reload the representative approves; the filing reads Approved and every form is stamped",
      sql(`select status from review_round_filing where round_id='${d.r2}'`) === "approved" && sql(`select count(*) from review_round_form where round_id='${d.r2}' and file_kind<>'waits' and stamped_at is null`) === "0");
    await shot("08-round-2-approved");

    // 7 Round 1: the spouse's filing, its one withdrawn form, the one-click re-approve (P-412)
    await p.goto(`${BASE}/cases/${d.caseId}/representative-review/${d.r1}`);
    await p.locator(`[data-review-filing="${d.fS}"]`).waitFor(T);
    await p.locator(`#rf-${d.fS}`).click();
    await p.locator("[data-change-only]").waitFor(T);
    const withdrawn = p.locator(`[data-review-filing="${d.fS}"] [data-review-form][data-state=approval_withdrawn]`);
    ok("C8.3 walk 9 pass (P-412 F1, §5): only the form a later change touched reads \"Approval withdrawn: … changed by …\"; the footer offers \"Re-approve 1 changed form\"",
      (await withdrawn.count()) === 1 && (await p.locator("[data-withdrawn]").innerText()).startsWith("Approval withdrawn: ") && (await p.locator("[data-withdrawn]").innerText()).includes(` changed by ${officerName}`) && /Re-approve 1 changed form/.test(await p.locator("[data-reapprove]").innerText())
        && (await p.locator(`[data-review-filing="${d.fS}"] [data-review-form][data-state=approved]`).count()) >= 1);
    await shot("09-approval-withdrawn-change-only");
    // Keyboard first: Tab from the form's own button lands on its chip (a real key press, as a person moves).
    await withdrawn.getByRole("button").focus();
    // The focus may scroll the page; that scroll event fires in the next frame, and Radix closes an open tooltip on a scroll
    // of the trigger's page (react-tooltip handleScroll). Let it land before Tab opens the tooltip (ci run 45015083775,
    // shard 20: scrollY 9 → 460 on focus, the scroll event after the Tab, the tooltip closed; 2 of 17 local runs).
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.keyboard.press("Tab");
    // LR-110 (this step's first-try failure in CI, 22-25 Nov: the tooltip never shown, or gone before it was read): a focus
    // still scrolls the page now and then; that scroll, just after the tooltip opened, closed it. One is made here every
    // run; the chip's tooltip must stay open for the keyboard user (as status.tsx's Tip does).
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => { window.scrollBy(0, window.scrollY > 40 ? -40 : 40); requestAnimationFrame(r); })));
    // QA-624, QA-529: one auto-waiting read (the tooltip with its words), never a waitFor and then a second innerText call
    // that waits 30 s when the tooltip re-renders in between; the outcome is the step's result, said either way.
    const tipSaid = await p.getByRole("tooltip").filter({ hasText: /Approved earlier; a fact on it changed since, so the representative checks it again\./ }).first().waitFor(T).then(() => true, () => false);
    ok("C8.3 walk 10 pass (m5, BIC-14): the chip's tooltip opens on keyboard focus and says how it differs from \"Changed since review\"", tipSaid, tipSaid ? undefined : await p.getByRole("tooltip").allInnerTexts());
    await shot("10-withdrawn-tooltip");
    await p.locator("[data-reapprove]").click();
    await p.waitForURL((u) => !u.pathname.endsWith(d.r1), T);
    await p.locator("[data-review-filing][data-status=approved]").waitFor(T);
    ok("C8.3 walk 11 pass (P-412): one click re-approves the changed form: a new round, approved, and C7.6's review line is closed again",
      sql(`select kind from review_round where case_id='${d.caseId}' order by number desc limit 1`) === "reapprove" && !((await call("GET", `/runtime/cases/${d.caseId}/prepare`)).body?.readiness ?? []).find((x) => x.filing === d.fS)?.warns.some((w) => w.code === "representative_review"));
    await shot("11-reapproved");
    await axe("the re-approved round");
    // QA-436 (bulk Minor E): with every filing of the round approved, the page says the review is done, names the next
    // step, and offers the way to it (Ready to file, the case's Forms tab); on main it said nothing.
    const doneWords = await p.locator("[data-round-done]").first().innerText({ timeout: 10_000 }).catch(() => "");
    await p.locator("[data-round-next]").click().catch(() => undefined);
    // UI-9: Ready to file is on the Forms tab, so the way to it lands at /cases/:id/forms#readiness-h.
    const toForms = await p.waitForURL((u) => u.pathname === `/cases/${d.caseId}/forms` && u.hash === "#readiness-h", T).then(() => true, () => false);
    ok("C8.3 walk 11r pass (QA-436): every filing approved: \"Review done\" says so and names Ready to file; Open Ready to file opens the case's Ready to file",
      /^(The filing is|Both filings are|All \d+ filings are) approved\. Next: Ready to file/.test(doneWords) && toForms, { doneWords, url: p.url() });

    // 7b Break M2 and review m7: two open filings; "Open the review" selects its own filing; a box ticks the filing it sits under
    await call("POST", `/runtime/cases/${d.caseId}/reviews`, { filings: [d.fP, d.fS] }, d.officer);
    await p.goto(`${BASE}/cases/${d.caseId}/forms`);
    await p.locator(`[data-readiness-filing="${d.fS}"] a`, { hasText: "Open the review" }).click();
    await p.locator(`[data-review-filing="${d.fS}"][data-status=under_review]`).waitFor(T);
    const rN = new URL(p.url()).pathname.split("/").pop();
    ok("C8.3 walk 11b pass (review m7): \"Open the review\" on a filing opens the review with that filing selected (and opened by the representative)",
      (await p.locator(`#rf-${d.fS}`).getAttribute("aria-current")) === "true" && sql(`select status from review_round_filing where round_id='${rN}' and filing_id='${d.fS}'`) === "under_review");
    await p.locator(`#rf-${d.fP}`).click();
    await p.locator(`[data-review-filing="${d.fP}"][data-status=under_review]`).waitFor(T);
    await p.locator(`#rf-${d.fS}`).click();
    const pBox = p.locator(`[data-review-filing="${d.fP}"] [data-check="default:no_critical"] input`);
    await pBox.focus();
    await p.keyboard.press("Space");
    await p.waitForFunction((sel) => document.querySelector(sel)?.checked === true, `[data-review-filing="${d.fP}"] [data-check="default:no_critical"] input`, T);
    const tickOf = (fid) => sql(`select coalesce(c.ticked_by,'') from review_check c join review_round_filing f on f.id=c.round_filing_id where f.round_id='${rN}' and f.filing_id='${fid}' and c.item_key='default:no_critical'`);
    ok("C8.3 walk 11c fail (break M2): with another filing selected, a box under the first filing ticks that filing's item, never the selected one's", tickOf(d.fP) === d.rep && tickOf(d.fS) === "", { p: tickOf(d.fP), s: tickOf(d.fS) });
    await shot("11c-two-open-filings");

    // 7c Review M1: a solo firm re-approves from the page, with the self-review statement
    await as(d.solo.actor);
    await p.goto(`${BASE}/cases/${d.solo.caseId}/representative-review/${d.solo.round}`);
    await p.locator("[data-reapprove]").click();
    const rd = p.locator("[data-reapprove-dialog]");
    await rd.waitFor(T);
    await p.locator("[data-confirm-reapprove]").click();
    await rd.getByRole("alert").waitFor(T);
    const noStatement = await rd.getByRole("alert").innerText();
    await shot("11d-solo-reapprove-statement");
    await rd.locator("[data-self]").check();
    await p.locator("[data-confirm-reapprove]").click();
    await p.waitForURL((u) => !u.pathname.endsWith(d.solo.round), T);
    await p.locator("[data-review-filing][data-status=approved]").waitFor(T);
    ok("C8.3 walk 11d pass (review M1): a solo firm re-approves from the page: the dialog asks the self-review statement (without it the server's words, no field names), with it the filing is re-approved as Self-reviewed",
      /I prepared and reviewed this filing myself/.test(noStatement) && !/self: true/.test(noStatement) && sql(`select f.review_kind from review_round_filing f join review_round r on r.id=f.round_id where r.case_id='${d.solo.caseId}' and r.kind='reapprove'`) === "self_reviewed", noStatement);
    await as(d.rep);

    // 8 Empty and loading states
    const e = await call("POST", "/runtime/cases", { combinationId: sql("select id from combination where combination_key='vv.single'"), reference: `WALK-C83-${Date.now().toString(36)}`, clientActor: "user-P", principal: { displayName: "Sample Client E" }, representative: d.rep, caseOfficers: [d.officer] }, d.officer);
    await p.goto(`${BASE}/cases/${e.body?.id}/representative-review`);
    await p.locator("[data-review-empty]").waitFor(T);
    ok("C8.3 walk 12 pass (§4 empty): with nothing sent, the page teaches \"Send for review\"", /Nothing is sent for review yet/.test(await p.locator("[data-review-empty]").innerText()) && /Send for review/.test(await p.locator("[data-review-empty]").innerText()));
    await shot("12-empty");
    await p.route("**/api/runtime/reviews/*", async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); });
    await p.goto(`${BASE}/cases/${d.caseId}/representative-review/${d.r1}`);
    await p.locator("[data-review-loading]").waitFor(T);
    ok("C8.3 walk 13 pass (§4 loading): a skeleton while the review loads, never \"nothing\" before the data", (await p.locator("[data-review-loading]").count()) === 1);
    await shot("13-loading");
    await p.unroute("**/api/runtime/reviews/*");
  } catch (x) {
    ok(`the walk ran to its end (stopped: ${x.message.split("\n")[0]})`, false, { errors, at: x.stack?.split("\n").find((l) => l.includes("check_c83")) });
    await shot("zz-stopped");
  } finally {
    await browser.close();
    ok("the page threw no script error", errors.length === 0, errors);
    console.log(`\n${pass}/${pass + fail} passed`);
    process.exit(fail ? 1 : 0);
  }
})();
