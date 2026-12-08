// PL-19 NUMBERS-AGREE (round-2 UX audit fix 9; UX-3, UX-6, UX-20; QA-240), walked in a real browser like a person on
// Demo › Reset to the six (where the audit saw "7 to fix", "6 problems block release" and "13 problems to fix" on one
// pathway, and "Waiting for the immigration expert: Choose the checklist page (No page matches)").
//   Rule 1 (UX-6): a pathway shows one count of the problems that block release in all three places (the Review and
//     release tab's badge, step 5 of the setup strip, the Overview's Rules and checks tile), the API's
//     setup.counts.blocking, and Review and release's first step card says the same. Pass: every one of the six agrees;
//     fail case: forms with no field map are not counted again (they are "Map N forms").
//   Rule 2 (UX-3): no next step names a page that cannot take it. Pass: as the author, the approver and the expert, the
//     header never names the checklist page, and its link opens a page that has the place it points at; fail case: the
//     checklist page's choice is still open on step 1 of the strip (kept, just never the next step).
// 1440 px, axe (WCAG 2.2 AA) on the header and the Overview. Rules only, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_pl19 4491 start && node studio/tests/check_pl19_numbers_browser.cjs 4491
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const PORT = Number(process.argv[2] ?? 4491), BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS ?? "";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
let fail = 0, pass = 0;
const step = (name, ok, detail) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 400)}` : ""}`); };
const num = (re, text) => { const m = re.exec(text ?? ""); return m ? Number(m[1]) : 0; };
const BLOCK = /(\d+) problems? blocks? release/;

(async () => {
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const OWN = { connection: "close" }; // a fresh connection per call (check_bk3_links_browser.cjs: ECONNRESET at 6 s idle)
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": init.actor ?? "user-A", "content-type": "application/json", ...OWN }, ...(init.data ? { data: init.data } : {}), timeout: 600000 }); let body = null; try { body = await r.json(); } catch { /* no body */ } return { status: r.status(), body }; };
  const as = async (actor) => { await p.goto(`${BASE}/inbox`); await p.evaluate((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* ignore */ } }, actor); };
  const axe = async (name, sel) => {
    const r = await new AxeBuilder({ page: p }).include(sel).withTags(TAGS).analyze();
    step(`${name}: axe finds no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | "));
  };

  await p.goto(BASE);
  const six = await api("/demo/reset-to-six", { method: "POST", data: { confirm: "RESET" } });
  const combos = six.body?.combinations ?? [];
  step("setup: Demo › Reset to the six loads six pathways", six.status < 300 && combos.length === 6, { status: six.status, n: combos.length });

  // Rule 1: one count in all three places (and on Review and release).
  const seen = [];
  for (const c of combos) {
    const want = (await api(`/combinations/${c.id}/summary`)).body?.setup?.counts?.blocking;
    await as("user-A"); await p.goto(`${BASE}/c/${c.id}/overview`);
    await p.locator("[data-setup-strip]").waitFor({ timeout: 30000 });
    await p.locator("[data-overview]").getByText(/Rules and checks/).waitFor({ timeout: 30000 });
    const badgeEl = p.locator('[data-tab="review"] [data-badge-tone="danger"]');
    const badge = (await badgeEl.count()) ? Number(await badgeEl.getAttribute("data-step-badge")) : 0;
    const strip = num(BLOCK, await p.locator('[data-step-row="release"] [data-step-summary]').innerText());
    const tile = num(/(\d+) problems? blocks? release: see them/, await p.locator("[data-overview]").innerText());
    const tabName = await p.locator('[data-tab="review"]').getAttribute("aria-label");
    await p.goto(`${BASE}/c/${c.id}/review`);
    await p.getByText(/Author submits/).first().waitFor({ timeout: 30000 });
    const card = p.locator("text=/draft changes?;|Counting draft changes|Submitted by/").first();
    await p.waitForFunction(() => !/counting problems/.test(document.body.innerText), null, { timeout: 30000 });
    const review = num(BLOCK, await card.innerText());
    // The list under the card: its other problems, plus the boxes above it (no form or document line, numbers without a
    // source), add up to the card's number (review I1: before, "13 other errors (block submission)" beside 7).
    const listText = (await p.locator("[data-validation-count]").count()) ? await p.locator("[data-validation-count]").innerText() : "";
    const boxes = await p.locator("[data-no-form-line], [data-no-document-line]").count();
    const unsourced = ((await api(`/combinations/${c.id}`)).body?.draft?.problems ?? []).filter((x) => x.level === "error" && x.gate === "no-source").length;
    const list = num(/(\d+)(?: other)? problems? blocks? release/, listText) + boxes + unsourced;
    const listOld = /error.*block submission/.test(listText);
    // Review I1 (of 644331f): an empty draft is said, never "no problem blocks release" beside an error that does; every
    // error row under the header is counted in it ("Nothing to release yet" is its own box, never a row).
    const empty = ((await api(`/combinations/${c.id}`)).body?.draft?.problems ?? []).some((x) => x.code === "nothing_to_release");
    const cardText = await card.innerText();
    const errRows = await p.locator("[data-problem]").evaluateAll((els) => els.filter((e) => /error/.test(e.previousElementSibling?.textContent ?? "")).map((e) => e.textContent ?? ""));
    const said = { empty, card: /nothing to release yet/.test(cardText) && !/no problem blocks release/.test(cardText), box: await p.locator("[data-nothing-to-release]").count() === 1, rowsCounted: errRows.length <= num(/(\d+)(?: other)? problems? blocks? release/, listText) + num(/(\d+) forms? to map/, listText) && !errRows.some((t) => /Nothing to release yet/.test(t)) };
    seen.push({ label: c.label, want, badge, strip, tile, review, list, listOld, tabName, said });
    if (SHOTS && want) { await p.goto(`${BASE}/c/${c.id}/overview`); await p.locator("[data-setup-strip]").waitFor(); await p.screenshot({ path: `${SHOTS}/pl19-${seen.length}-overview@1440.png`, fullPage: false }); }
  }
  const agree = seen.filter((s) => typeof s.want === "number" && s.badge === s.want && s.strip === s.want && s.tile === s.want && s.review === s.want && s.list === s.want && !s.listOld);
  step("PL-19 rule 1 (UX-6): on each of the six, the badge, step 5, the tile and Review and release show the API's one count", agree.length === seen.length && seen.length === 6, seen.filter((s) => !agree.includes(s)).length ? seen.filter((s) => !agree.includes(s)) : seen.map((s) => `${s.label}: ${s.want}`));
  const emptyOnes = seen.filter((s) => s.said.empty);
  step("PL-19 rule 1 (review I1): an empty draft's Review and release says \"nothing to release yet\" in the card and its own box, never \"no problem blocks release\"; every error row is in the header's count", emptyOnes.length > 0 && emptyOnes.every((s) => s.said.card && s.said.box) && seen.every((s) => s.said.rowsCounted) && seen.filter((s) => !s.said.empty).every((s) => !s.said.box), seen.map((s) => `${s.label}: ${JSON.stringify(s.said)}`));
  step("PL-19 rule 1: at least one of the six has problems that block release (the count is shown, not only zeros)", seen.some((s) => s.want > 0), seen.map((s) => s.want));
  const blocked = seen.find((s) => s.want > 0);
  step("PL-19 rule 1: the tab's name says it in full words to a screen reader too", !!blocked && (blocked.tabName ?? "").includes(`${blocked.want} to fix`), blocked?.tabName);
  // Fail case: before, the tile counted every error but release lines (13 on Visitor visa) and Review and release every
  // error (14): a form with no field map is its own step ("Map N forms") and is never counted again here.
  const vv = combos.find((x) => x.label === blocked?.label);
  const errsOf = vv ? ((await api(`/combinations/${vv.id}`)).body?.draft?.problems ?? []).filter((x) => x.level === "error") : [];
  const maps = errsOf.filter((x) => x.code === "no_field_map").length;
  step("PL-19 rule 1 (fail case): forms with no field map are not counted again (all errors minus the maps, shown as forms to map)", !!blocked && maps > 0 && blocked.want === errsOf.length - maps && blocked.tile !== errsOf.length - errsOf.filter((x) => x.where === "Release").length, { want: blocked?.want, errors: errsOf.length, maps });

  // Rule 2: a next step a person can take, for each of the three people.
  const bad = [], followed = [], strip2 = [];
  let stillOpen = 0;
  for (const c of combos) for (const who of ["user-A", "user-B", "user-C"]) {
    await as(who); await p.goto(`${BASE}/c/${c.id}/overview`);
    await p.locator("[data-setup-strip]").waitFor({ timeout: 30000 });
    const head = p.locator("[data-header-next]");
    if (!(await head.count())) continue; // retired: no next step
    const words = await head.innerText();
    if (/No page matches|checklist page|Waiting for the immigration expert: Confirm who can apply/i.test(words)) bad.push(`${c.label} (${who}): ${words.replace(/\s+/g, " ")}`);
    if (who === "user-A" && /checklist page/i.test(await p.locator('[data-step-row="pages"]').innerText().catch(() => ""))) stillOpen++;
    // Review I2: the strip agrees with the header: the step marked next is the next step's, says no "After …", and the
    // checklist page's item is words, not a link to a line that cannot take it.
    const nextRow = p.locator('[data-step-row][data-mark="next"], [data-step-row][data-mark="waiting"], [data-step-row][data-mark="ai"]').first();
    if (await nextRow.count() && /^After /m.test(await nextRow.innerText())) strip2.push(`${c.label} (${who}): the step marked next says "After …"`);
    if (await p.locator('[data-step-row="pages"] a', { hasText: /checklist page/i }).count()) strip2.push(`${c.label} (${who}): step 1 links the checklist page`);
    const link = head.locator("a").first();
    if (!(await link.count())) continue;
    const href = await link.getAttribute("href");
    if (!href || !href.startsWith("/c/")) continue; // proposals and AI runs: their own pages, walked by their checks
    await p.goto(`${BASE}${href}`);
    const focus = new URL(href, BASE).searchParams.get("focus");
    const landed = focus ? await p.locator(`[data-focus="${focus}"], [data-focus-also~="${focus}"]`).first().waitFor({ timeout: 20000 }).then(() => true, () => false)
      : await p.locator('[role="tabpanel"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
    followed.push(`${c.label} (${who}) → ${href}: ${landed ? "landed" : "NOT LANDED"}`);
  }
  step("PL-19 rule 2 (UX-3, QA-240): no next step names the checklist page, as the author, the approver or the expert", !bad.length, bad.length ? bad : "none");
  step("PL-19 rule 2: each next step's link opens a page holding the place it points at", followed.length > 0 && followed.every((f) => f.endsWith("landed")), followed.filter((f) => !f.endsWith("landed")).length ? followed.filter((f) => !f.endsWith("landed")) : `${followed.length} followed`);
  step("PL-19 rule 2 (review I2): the strip's next step matches the header (no \"After …\" on it) and step 1 has no link to the checklist page", !strip2.length, strip2.length ? strip2 : "none");
  step("PL-19 rule 2 (fail case): the checklist page's choice is still listed on step 1 of the strip (kept, never the next step)", stillOpen > 0, stillOpen);

  if (blocked) {
    const c = combos.find((x) => x.label === blocked.label);
    await as("user-A"); await p.goto(`${BASE}/c/${c.id}/overview`); await p.locator("[data-setup-strip]").waitFor();
    await axe("Overview at 1440 px", "main");
  }
  // Breaker M1 and M2: a rule removed on the page updates every place without a reload (the save refreshes the summary,
  // and the removal moves the server's cached rows). The six have no shared fields to write a rule on, so this part runs
  // on the configured checkpoint: a rule is added through the API, then removed with the page's own Remove.
  await api("/demo/reset", { method: "POST", data: { confirm: "RESET" } });
  const conf = await api("/demo/load", { method: "POST", data: { sample: "configured" } });
  const target = (conf.body?.combinations ?? []).find((x) => /visitor visa/i.test(x.label)) ?? (conf.body?.combinations ?? [])[0];
  const yn = ((await api("/library/fields")).body ?? []).find?.((f) => (f.valueType ?? f.value_type) === "yes_no" && f.status !== "RETIRED");
  const ynKey = yn?.key ?? yn?.canonicalFieldKey ?? yn?.canonical_field_key;
  const changesOf = async () => (await api(`/combinations/${target.id}/summary`)).body?.changes ?? 0;
  const draftWords = (n) => (n ? `${n} draft change${n === 1 ? "" : "s"}` : "draft matches the release");
  const c0 = target ? await changesOf() : 0;
  const added = target && ynKey ? await api(`/combinations/${target.id}/rules`, { method: "POST", data: { condition: { subjectKind: "EACH_APPLICANT", op: "eq", field: ynKey, value: true }, thenPlain: "PL-19 page rule", forWhom: "each_applicant" } }) : { status: 0 };
  step("setup: the configured checkpoint, and a rule added to one of its pathways through the API", conf.status < 300 && added.status < 300, { conf: conf.status, added: added.status, ynKey });
  if (added.status < 300) {
    await as("user-A"); await p.goto(`${BASE}/c/${target.id}/questionnaires`);
    const ruleRow = p.locator("[data-rules] tr", { hasText: "PL-19 page rule" });
    await p.locator("[data-rules]").getByText(/Rules used here/).first().click(); // the fold opens like a person opens it
    await ruleRow.waitFor({ timeout: 30000 });
    const facts = p.locator("h1").first().locator("xpath=../following-sibling::p[1]");
    const c1 = await changesOf();
    const sawAdded = await facts.filter({ hasText: draftWords(c1) }).waitFor({ timeout: 20000 }).then(() => true, () => false);
    await ruleRow.getByRole("button", { name: /Edit/ }).click();
    await p.getByRole("dialog").getByRole("button", { name: "Remove", exact: true }).click();
    await ruleRow.waitFor({ state: "detached", timeout: 30000 });
    const want = (await api(`/combinations/${target.id}/summary`)).body?.setup?.counts?.blocking;
    const c2 = await changesOf();
    const settled = await facts.filter({ hasText: draftWords(c2) }).waitFor({ timeout: 15000 }).then(() => true, () => false);
    const badgeEl = p.locator('[data-tab="review"] [data-badge-tone="danger"]');
    const badge = (await badgeEl.count()) ? Number(await badgeEl.getAttribute("data-step-badge")) : 0;
    step("PL-19 (breaker M1, M2): after Remove, with no reload, the header's draft changes go back (API before, with and after the rule) and the badge is the API's count", c1 > c0 && c2 === c0 && sawAdded && settled && badge === want, { c0, c1, c2, sawAdded, settled, badge, want, facts: await facts.innerText() });
  }

  step("no page error on the walk", !errs.length, errs.slice(0, 3));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
