// MINOR-BATCH-S2 (screens minor batch, 13 Dec): QA-177, QA-179, QA-186 fixed; QA-172, QA-178, QA-204, QA-304 closed by
// their proof lines (they pass on main e57e8e959 too). Each fix line names its finding and fails on main's code.
//   QA-186 C5.x: Review and release counts the combinations' draft changes once: "3 draft changes across 1 combination
//          and 73 library changes", never the server's total (76 = 3 + 73) beside the library changes again.
//   QA-179 C11.10: each "Needs you" names its unit: Programs "n combinations", To review "n items".
//   QA-177 C5.4: the Source panel fills in the item's own quote only when it states the number; otherwise the words
//          field starts empty with "Copy the words from the page that state 18."
//   QA-178 (proof) C5.4: after Approve and release on the Review and release tab, the header reads the new release and
//          "draft matches the release" without a reload.
//   QA-304 (proof) C6.9: the case check's link to an answer not yet confirmed puts focus on that answer; since ELIG-OFF-CASE
//   (P-1095 (3)) the case check is off the case, so the check is that its old address lands on the case with no such link.
//   QA-204 (proof) C11.7: Reset to the six finishes within "about half a minute" (under 45 s) on this copy.
//   QA-172 (proof) C4.1: no Questionnaires page shows a raw section key (snake_case) on the configured checkpoint or the six.
// US$0, live AI off. Never the demo. Run from prototype/:
//   zsh studio/tools/isolated.sh screens_mb2 4441 start && tsx studio/tests/check_minor_batch_s2.ts 4441 xr_studio_screens_mb2
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { statesValue } from "../engine/states-value.ts";
import { itemQuoteFor } from "../web/src/components/source-quote.ts";

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A", APPROVER = "user-B", OFFICER = "user-O";
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);

// A known start, the checkpoint as loaded: a copy that holds anything (a run before this one) is reset first.
if (sql(`select count(*) from combination`) !== "0") await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
const loaded = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
const vv = sql(`select id from combination where combination_key='vv.single'`);

const browser = await chromium.launch(launchLib.chromiumOptions());
const pageAs = async (actor: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  ctx.setDefaultTimeout(30_000); ctx.setDefaultNavigationTimeout(120_000);
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* blocked */ } }, actor);
  return ctx.newPage();
};
const settle = (p: Page) => p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 30_000 }).catch(() => { throw new Error("the page stayed busy for 30 s"); });
// A key as a word on its own; a file path in a Sample note ("research_notes/…") is not a section title.
const SNAKE = /(?<![\w/.-])[a-z]+(?:_[a-z]+)+(?![\w/.-])/g;
const rawKeysOnQuestionnaires = async (p: Page) => {
  const found: string[] = [];
  for (const id of sql(`select id from combination where retired_at is null order by label`).split("\n").filter(Boolean)) {
    await p.goto(`${BASE}/c/${id}/questionnaires`); await p.locator("main h2").first().waitFor({ timeout: 60_000 }); await settle(p);
    found.push(...((await p.locator("main").innerText()).match(SNAKE) ?? []).map((k) => `${id.slice(0, 8)}:${k}`));
  }
  return found;
};

const section = async (name: string, fn: () => Promise<void>) => { try { await fn(); } catch (e) { ok(`${name}: the section ran to its end`, false, String(e).slice(0, 400)); } };
try {
  // ------------------------------------------------------------------ QA-186 (browser, the approver)
  await section("QA-186", async () => {
    const d = (await call("GET", "/draft", undefined, APPROVER)).body;
    const inRows = (d?.rows ?? []).reduce((n: number, r: { changes: number }) => n + r.changes, 0);
    const libN = (d?.library ?? []).filter((l: { will_release?: boolean }) => l.will_release !== false).length;
    const p = await pageAs(APPROVER);
    await p.goto(`${BASE}/release`); await p.getByRole("heading", { name: "Review and release" }).waitFor(); await settle(p);
    const line = (await p.locator("p[aria-live=polite]").filter({ hasText: "draft change" }).first().innerText()).replace(/\s+/g, " ");
    const want = `${inRows} draft change${inRows === 1 ? "" : "s"} across ${d.rows.length} combination${d.rows.length === 1 ? "" : "s"} and ${libN} library change${libN === 1 ? "" : "s"}`;
    ok("QA-186 set-up: the checkpoint's draft has combination changes and library changes, and the server's total adds both", inRows > 0 && libN > 0 && d.changes === inRows + libN, { inRows, libN, changes: d.changes });
    ok(`QA-186 Review and release reads "${want}", the library changes counted once`, line.startsWith(want) && !line.startsWith(`${d.changes} draft change`), line);
    // Break N2 (round 1): with only library changes, the sentence names them alone, never "0 draft changes across 0
    // combinations". The checkpoint cannot reach that state, so the draft is answered in the browser with no rows.
    await p.route("**/api/draft", async (r) => { const res = await r.fetch(); const j = await res.json(); await r.fulfill({ response: res, json: { ...j, rows: [], changes: libN } }); });
    await p.reload(); await p.getByRole("heading", { name: "Review and release" }).waitFor(); await settle(p);
    const only = (await p.locator("p[aria-live=polite]").filter({ hasText: "library change" }).first().innerText()).replace(/\s+/g, " ");
    ok(`QA-186 (break N2) only library changes: the sentence starts "${libN} library changes", with no "0 draft changes"`, only.startsWith(`${libN} library change`) && !/\b0 draft change|0 combination/.test(only), only.slice(0, 160));
    await p.unroute("**/api/draft");
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-179 (browser, the author)
  await section("QA-179", async () => {
    const p = await pageAs(AUTHOR);
    await p.goto(BASE); const chip = p.locator("[data-needs-you]").first(); await chip.waitFor({ timeout: 60_000 }); await settle(p);
    const progText = (await chip.innerText()).replace(/\s+/g, " ").trim();
    const n = Number(progText.match(/\d+/)?.[0] ?? NaN);
    ok("QA-179 Programs: Needs you names its unit (\"Needs you 5 combinations\")", progText === `Needs you ${n} combination${n === 1 ? "" : "s"}`, progText);
    await p.goto(`${BASE}/review`); await p.getByRole("group", { name: "Show items" }).waitFor(); await settle(p);
    const views = (await p.getByRole("group", { name: "Show items" }).getByRole("button").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
    ok("QA-179 To review: each view's count names its unit (\"Needs you · 17 items\")", views.length === 4 && views.every((t) => /^(Needs you|Waiting for others|Running|All) · \d+ items?$/.test(t)), views);
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-304 (proof, browser, the case officer)
  await section("QA-304", async () => {
    const open = await call("POST", "/runtime/cases", { combinationId: vv, reference: `ACC-MB2-${Date.now() % 100000}`, clientActor: "user-P", principal: { displayName: "Sample Client MB2" } }, OFFICER);
    const c = { id: open.body?.id as string, p: (open.body?.people ?? []).find((x: { role: string }) => x.role === "principal")?.subject_id as string };
    const expiry = new Date(Date.now() + 3 * 365 * 86_400_000).toISOString().slice(0, 10);
    const put = (fact: string, value: unknown) => call("PUT", `/runtime/cases/${c.id}/answers/${c.p}/${fact}`, { value, expectedId: null }, OFFICER);
    const answered = [await put("person.passport_number", "SAMPLEMB2"), await put("person.passport_expiry_date", expiry), await put("person.criminal_history", false)];
    ok("QA-304 set-up: a Visitor visa case with three deciding answers not yet confirmed", !!c.id && answered.every((r) => r.status < 300), answered.map((r) => r.status));
    // ELIG-OFF-CASE (P-1095 (3)): the case check, where this link lived, is switched off on the case. What stays to prove:
    // its old address lands on the case, and no "rests on answers not confirmed" line or link is shown there.
    const p = await pageAs(OFFICER);
    await p.goto(`${BASE}/cases/${c.id}/eligibility`);
    const landed = await p.waitForURL((u) => u.pathname === `/cases/${c.id}`, { timeout: 20_000 }).then(() => true, () => false);
    await p.locator('[data-case-section="overview"]').waitFor({ timeout: 30_000 }); // UI-9: the case's own address is its Overview tab
    await p.waitForLoadState("networkidle");
    ok("QA-304 (ELIG-OFF-CASE): the case check's old address lands on the case, and no case check line points at an answer there", landed && (await p.locator("[data-resting-on]").count()) === 0, p.url());
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-178 (proof, browser, the approver)
  await section("QA-178", async () => {
    const form = sql(`select lineage_key from combination_form where combination_id='${vv}' and status='PUBLISHED' order by lineage_key limit 1`);
    const patched = await call("PATCH", `/combinations/${vv}/forms/${encodeURIComponent(form)}`, { copies: 2 }, AUTHOR);
    const sub = await call("POST", `/combinations/${vv}/submit`, { note: "MINOR-BATCH-S2 QA-178" }, AUTHOR);
    const before = (await call("GET", `/combinations/${vv}/summary`, undefined, APPROVER)).body?.row?.release?.pack;
    ok("QA-178 set-up: Visitor visa has one submitted draft change", patched.status < 300 && sub.status < 300 && typeof before === "number", { patched: patched.status, sub: sub.status, before });
    const p = await pageAs(APPROVER);
    await p.goto(`${BASE}/c/${vv}/review`); const go = p.getByRole("button", { name: /Approve and release/ }); await go.waitFor(); await settle(p);
    const was = ((await p.locator("main").innerText()).match(/In Release \d+[^\n]*/)?.[0] ?? "").replace(/\s+/g, " ");
    await go.click();
    const now = await p.waitForFunction(([pack]) => { const t = document.querySelector("main")?.textContent ?? ""; return t.includes(`In Release ${pack}`) && t.includes("draft matches the release") ? t : null; }, [before + 1], { timeout: 30_000 }).then(() => true, () => false);
    ok(`QA-178 (proof) the header reads "In Release ${before + 1} · draft matches the release" without a reload (it read "${was.slice(0, 60)}…")`, now, ((await p.locator("main").innerText()).match(/(In Release|Released)[^\n]*/)?.[0] ?? "").slice(0, 200));
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-177 (browser, the author)
  await section("QA-177", async () => {
    // The checkpoint's sample answer for the IMM 5476 line's minimum age (18) is taken away, so the number has no source
    // and its item's own quote ("… (if using an authorized representative) …") does not state 18.
    sql(`delete from source_entry where item_key='vv.single/form:IMM 5476' and value_path='min_age'`);
    const nums = (await call("GET", `/combinations/${vv}/sources`, undefined, AUTHOR)).body?.numbers ?? [];
    const n = nums.find((x: { key: string; value: string; state: string }) => x.key === "vv.single/form:IMM 5476" && x.value === "18");
    ok("QA-177 set-up: the number is missing a source and its item's quote is not about 18", n?.state === "missing" && !!n.item_quote && !/\b18\b/.test(n.item_quote), n && { state: n.state, quote: n.item_quote });
    const p = await pageAs(AUTHOR);
    await p.goto(`${BASE}/c/${vv}/review`); const block = p.locator("[data-unsourced]"); await block.waitFor({ timeout: 60_000 }); await settle(p);
    const more = block.getByRole("button", { name: /^Show all \d+ items$/ }); if (await more.count()) await more.click();
    await block.locator(`[data-unsourced-item="${n.key}"] [data-unsourced-number="${n.address}"] button`).click();
    const card = p.locator(`[data-source-panel] [data-source-number="${n.address}"]`); await card.waitFor();
    const words = card.getByRole("textbox", { name: /The words that state the number/ });
    const typed = await words.inputValue(), hint = (await card.innerText()).replace(/\s+/g, " ");
    ok("QA-177 the words field starts empty, not filled with a quote that does not state 18", typed === "", typed.slice(0, 120));
    ok("QA-177 the hint says to copy the page's words that state 18", hint.includes("Copy the words from the page that state 18."), hint.slice(0, 300));
    // Pass case through the panel (review round 1, I1): the same line's quote made to state 18 (on this copy only) is filled
    // in as it is, with the "Filled in from the item's own quote" hint (G1's review m6, kept).
    const stating = "Test data, not an official quote: the representative must be at least 18 years old.";
    sql(`update combination_form set source_quote='${stating}' where combination_id='${vv}' and lineage_key='IMM 5476'`);
    const n2 = ((await call("GET", `/combinations/${vv}/sources`, undefined, AUTHOR)).body?.numbers ?? []).find((x: { key: string; address: string }) => x.key === n.key && x.address === n.address);
    await p.keyboard.press("Escape"); await p.locator("[data-source-panel]").waitFor({ state: "detached" });
    await p.reload(); await block.waitFor({ timeout: 60_000 }); await settle(p);
    if (await more.count()) await more.click();
    await block.locator(`[data-unsourced-item="${n.key}"] [data-unsourced-number="${n.address}"] button`).click(); await card.waitFor();
    const filled = await words.inputValue(), hint2 = (await card.innerText()).replace(/\s+/g, " ");
    ok("QA-177 pass set-up: the item's quote now states 18", n2?.state === "missing" && n2?.item_quote === stating, n2 && { state: n2.state, quote: n2.item_quote });
    ok("QA-177 pass: a quote that states 18 starts filled in, with the \"Filled in from the item's own quote, which states 18\" hint", filled === stating && hint2.includes("Filled in from the item's own quote, which states 18."), { filled: filled.slice(0, 120), hint: hint2.slice(hint2.indexOf("The words"), hint2.indexOf("The words") + 200) });
    // Fresh reviewer (3b9d831b) I1: a "changed" number keeps its old source's words (about 17, the item's own quote then);
    // the hint must not say they state 18. It asks for the page's words that do.
    const q17 = "Test data, not an official quote: the representative must be at least 17 years old.";
    sql(`update combination_form set source_quote='${q17}' where combination_id='${vv}' and lineage_key='IMM 5476'`);
    sql(`insert into source_entry (id, workspace_id, item_kind, item_key, value_path, value, citation_url, citation_quote, citation_date, created_by, updated_by, created_at, updated_at)
         select gen_random_uuid(), c.workspace_id, '${n.kind}', '${n.key}', '${n.address}', '17', 'https://www.canada.ca/en/immigration-refugees-citizenship.html', '${q17}', current_date, '${AUTHOR}', '${AUTHOR}', now(), now() from combination c where c.id='${vv}'`);
    const n3 = ((await call("GET", `/combinations/${vv}/sources`, undefined, AUTHOR)).body?.numbers ?? []).find((x: { key: string; address: string }) => x.key === n.key && x.address === n.address);
    await p.keyboard.press("Escape"); await p.locator("[data-source-panel]").waitFor({ state: "detached" });
    await p.reload(); await block.waitFor({ timeout: 60_000 }); await settle(p);
    if (await more.count()) await more.click();
    await block.locator(`[data-unsourced-item="${n.key}"] [data-unsourced-number="${n.address}"] button`).click(); await card.waitFor();
    const rewrite = card.getByRole("button", { name: /Write a new source/ }); if (await rewrite.count()) await rewrite.first().click();
    await words.waitFor();
    const old17 = await words.inputValue(), hint3 = (await card.innerText()).replace(/\s+/g, " ");
    ok("QA-177 changed set-up: the number reads Changed (its source was for 17, the item's quote is about 17)", n3?.state === "changed" && n3?.item_quote === q17, n3 && { state: n3.state, quote: n3.item_quote });
    ok("QA-177 changed: words about 17 never carry \"which states 18\"; the hint asks for the page's words that state 18", old17 === q17 && !hint3.includes("which states 18") && hint3.includes("Copy the words from the page that state 18."), { words: old17.slice(0, 80), hint: hint3.slice(hint3.indexOf("The words"), hint3.indexOf("The words") + 200) });
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-172 (proof) on the checkpoint
  await section("QA-172", async () => {
    const p = await pageAs(AUTHOR);
    const raw = await rawKeysOnQuestionnaires(p);
    ok("QA-172 (proof) configured checkpoint: no Questionnaires page shows a raw section key", raw.length === 0, raw.slice(0, 10));
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-204 (proof) Reset to the six, timed
  await section("QA-204", async () => {
    const t = Date.now();
    const six = await call("POST", "/demo/reset-to-six", { confirm: "RESET" }, AUTHOR);
    const s = (Date.now() - t) / 1000;
    ok(`QA-204 (proof) Reset to the six finishes in under 45 s, "about half a minute" (${s.toFixed(1)} s)`, six.status < 300 && s < 45, { status: six.status, seconds: s, server: (six.body?.reset?.seconds ?? 0) + (six.body?.seconds ?? 0) });
    const p = await pageAs(AUTHOR);
    const raw = await rawKeysOnQuestionnaires(p);
    ok("QA-172 (proof) the six: no Questionnaires page shows a raw section key", raw.length === 0, raw.slice(0, 10));
    await p.context().close();
  });

  // ------------------------------------------------------------------ QA-177 pass case (the Source panel's own rule)
  await section("QA-177 pass", async () => {
    // Neither sample has a number whose item quote states it, so the panel's rule is read directly: a quote that states
    // the number is still filled in (G1's review m6, kept); one that does not starts empty (the browser lines above).
    const states = { item_quote: "Applicants must be at least 18 years old.", value: "18" };
    const not = { item_quote: "Use of a representative (IMM 5476) (if using an authorized representative)", value: "18" };
    ok("QA-177 pass: a quote that states 18 is filled in as it is", statesValue(states.item_quote, "18") && itemQuoteFor(states) === states.item_quote, itemQuoteFor(states));
    ok("QA-177 fail case: a quote that does not state 18 starts empty; no quote starts empty", itemQuoteFor(not) === "" && itemQuoteFor({ item_quote: null, value: "18" }) === "", itemQuoteFor(not));
  });
} catch (e) {
  ok("the check ran to its end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
