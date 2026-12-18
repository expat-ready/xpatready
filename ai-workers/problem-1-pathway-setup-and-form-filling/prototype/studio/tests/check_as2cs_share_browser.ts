// AS-2cs (concept product/screens/AS-2cs/concept.md BR-S1..BR-S5, challenge.md B1, M1-M4, m1, m2, m6; R1.107 W5 by
// screen; AG-3-34, AG-3-38, AG-3-41; P-607 (6)): the "Share with client" dialog on the Assessment panel, in a real browser
// against the real routes on an isolated copy. Program: the Ontario stream (j_107's loader), its two worked profiles
// ("eligible" and "not") from samples/provincial-streams/on.json; facts and runs go through FO-15b's routes (the run sheet
// is FO-15s's check), then every share step is a person's click. Each rule a pass and a fail:
//   S1 neutral lead: no Share button, the line "Engage the lead to share an assessment" | after Engage: the button;
//   S2 setting on, not reviewed: Share disabled, nothing stored | Mark reviewed in the dialog (with a note) enables it;
//   S3 preview: the PDF in a frame names the verdict and the disclaimer, one audit line, nothing stored | Share: one copy
//      stored, the toast, the copy on the person's Documents list, Open shows the stored PDF (W5 by screen, both profiles);
//   S4 the run changed after the preview (an override): Share stores nothing and says so | Share again stores the new copy;
//   S5 a Case Officer (no share key): no button, no line, no preview request | the Owner sees the button;
//   S6 a double click on Share stores one copy | setting off: an unreviewed run is shared, the dialog says "Not reviewed";
//   S7 routes: another person's copy under this person's path → 404, a preview on a neutral lead → 409, a Case Officer's
//      preview → 403 | the Owner's file route → the PDF.
// Then keyboard only (open, Mark reviewed, Share, focus back), axe-core (WCAG 2.2 AA) on every state, no sideways scroll
// at 375, 1024 and 1440 with the dialog open. Values are never written here: each comes from the stream's file. US$0.
//   zsh studio/tools/isolated.sh screens_as2cs 4563 start PLATFORM_IDENTITY=local && tsx studio/tests/check_as2cs_share_browser.ts 4563 xr_studio_screens_as2cs
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { asPrinted, textPdfLines } from "../api/src/front-office/assessment/client-copy-template.ts";
import { REVIEW_BEFORE_SHARING } from "../api/src/front-office/assessment/share.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import { loadStream, STREAMS_DIR, streamFiles, type StreamFile } from "./runtime/setup_provincial_streams.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4563), DBNAME = process.argv[3] ?? "xr_studio_screens_as2cs";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "AS-2cs", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const tag = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });

// --------------------------------------------------------------------------------------------- setup
const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
for (const { name, file } of streamFiles(["on"])) { const r = await loadStream(call, rawSql, file); ok(`setup: ${name} (${file.label}) loaded and released through the routes`, !r.problems.length, r.problems); }
ok("setup: Demo › Reset to the six, the Sample firms", six.status < 300, six.status);
type Profile = { role: string; known: Record<string, unknown> }[];
const ON = JSON.parse(readFileSync(join(STREAMS_DIR, "on.json"), "utf8")) as StreamFile & { combination_key: string; profiles: { eligible: Profile; not: Profile; not_fails: string } };
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const WS = await platformAuditWorkspaceId(db);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:AS-2cs-test", workspaceId: WS, reason: "AS-2cs test" });
const REL = sql(`select r.id from config_release r join combination c on c.id = r.combination_id where r.status = 'RELEASED' and c.combination_key = '${ON.combination_key.replace(/'/g, "''")}' order by r.version desc limit 1`);
ok("setup: Ontario's release found", !!REL, REL);
const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
const R = staffOf("user-R"), O = staffOf("user-O");   // Owner: every assessment key; Case Officer: run and view, no share or review (PF-3's seed)
async function signIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
}
const tok = { R: await signIn(R.email), O: await signIn(O.email) };
const api = async (method: string, path: string, body?: unknown, t = tok.R) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* bytes or text */ } return { status: r.status, body: b as any, type: r.headers.get("content-type") ?? "" }; // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
};
let n = 0;
/** A lead whose person has the profile's answers and one Ontario run (FO-15b's routes). */
async function assessed(profile: "eligible" | "not") {
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client ${profile}${tag}', 'Sample', 'as2cs-${profile}-${tag}-${n++}@example.com', 'test', now()) returning id`);
  const lid = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${R.id}', 'test', now()) returning id`);
  const facts = ON.profiles[profile].flatMap((p) => Object.entries(p.known).map(([key, value]) => ({ role: p.role, key, value })));
  const put = await api("PUT", `/front-office/people/${pid}/assessment/facts`, { facts });
  const run = await api("POST", `/front-office/people/${pid}/assessment/run`, { release_ids: [REL] });
  const aid = String(run.body?.assessments?.[0]?.id ?? "");
  if (put.status !== 200 || run.status !== 201 || !aid) ok(`setup: ${profile} lead assessed`, false, { put: put.status, run: run.status, body: run.body });
  return { pid, lid, aid };
}
const engage = (lid: string) => api("POST", `/front-office/leads/${lid}/engage`);
const copies = (aid: string) => Number(sql(`select count(*) from fo_assessment_share where assessment_id = '${aid}'`));
const audits = (action: string, aid: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and detail->>'assessmentId' = '${aid}'`));
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(t: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  // A blob: page (the PDF preview, the opened copy) has no session storage: the sign-in is put only where there is one.
  await ctx.addInitScript((x) => { try { window.sessionStorage?.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); } catch { /* a blob: page */ } }, t);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const panel = (p: Page) => p.locator("[data-assessment-panel]");
const dialog = (p: Page) => p.getByRole("dialog", { name: "Share with client" });
const openLead = async (p: Page, lid: string) => {
  await p.goto(`${BASE}/front-office/leads/${lid}`); await panel(p).locator("[data-assessment-card]").first().waitFor({ timeout: 30_000 });
  await panel(p).locator("[data-share-documents], [data-share-engage-line], [data-assess-read-only]").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (p: Page, where: string) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).include("[data-assessment-panel], [role=dialog]").analyze(); const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`AS-2cs axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`)); };
/** The PDF a blob: URL in the page holds, as its printed lines with spaces taken out. */
const blobText = async (p: Page, url: string) => { const bytes = await p.evaluate(async (u) => [...new Uint8Array(await (await fetch(u)).arrayBuffer())], url); return textPdfLines(new Uint8Array(bytes)).join(" ").replace(/\s+/g, ""); };
const has = (flat: string, t: string) => flat.includes(asPrinted(t).replace(/\s+/g, ""));
const WORDS = { LIKELY_ELIGIBLE: "Outcome: Likely eligible", NOT_ELIGIBLE: "Outcome: Not eligible" } as const;
// NIGHTLY-RED-1218 (nightly 18 Dec, run 50185395768 part 24: AG02-D9(3) "sent":1): "no message was sent by any share" is
// judged on this run's own people, never on the whole outbox. The copy's own Sample seed queues booking and signing emails
// at start (booking.mail jobs run after the server answers; on a local run the newest booking's host email was still
// unqueued when this suite counted), so a whole-table count moved without any share. A share can only message the person
// it is for: a row to one of this run's people (by its address, or its subject: the person or their lead) is a message.
const OURS = `(address like 'as2cs-%-${tag}-%@example.com' or subject_id in (select id from fo_person where email like 'as2cs-%-${tag}-%@example.com') or subject_id in (select l.id from fo_lead l join fo_person p on p.id = l.person_id where p.email like 'as2cs-%-${tag}-%@example.com'))`;
const sentToOurs = () => Number(sql(`select count(*) from msg_outbox where ${OURS}`));
const waitFor = async (f: () => boolean, ms = 10_000) => { for (const until = Date.now() + ms; !f() && Date.now() < until;) await new Promise((r) => setTimeout(r, 100)); return f(); };

try {
  // ------------------------------------------------------------------------------------- S1: the neutral lead
  const outboxBefore = sentToOurs();   // 0: nobody of this run exists yet; counted, not assumed
  const E = await assessed("eligible");
  const r = await pageAs(tok.R);
  await openLead(r, E.lid);
  await panel(r).locator("[data-share-engage-line]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs S1 fail (AG-3-38, AG02-D9(3)): on a neutral lead there is no Share with client button, and the line \"Engage the lead to share an assessment\" is shown",
    (await panel(r).locator("[data-share-open]").count()) === 0 && (await panel(r).locator("[data-share-engage-line]").innerText().catch(() => "")) === "Engage the lead to share an assessment");
  await axe(r, "a neutral lead's panel"); await shot(r, "neutral-lead-1440");
  const eng = await engage(E.lid);
  await openLead(r, E.lid);
  const open = panel(r).locator("[data-share-open]");
  await open.waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs S1 pass: after Engage the card shows Share with client and the line is gone", eng.status === 201 && (await open.count()) === 1 && (await panel(r).locator("[data-share-engage-line]").count()) === 0, { engage: eng.status });

  // ------------------------------------------------------------------------------------- S2, S3: review, preview, share
  await open.click(); await dialog(r).waitFor();
  const frame = dialog(r).locator("[data-share-preview]");
  await frame.waitFor({ timeout: 30_000 });
  const confirm = dialog(r).locator("[data-share-confirm]");
  ok("AS-2cs S2 fail (P-607 (6)): not reviewed with the setting on → \"Review first\", Share is disabled, nothing stored",
    await confirm.isDisabled() && (await dialog(r).getByText("Review first", { exact: false }).count()) > 0 && copies(E.aid) === 0);
  await confirm.click({ force: true }).catch(() => undefined); await r.waitForTimeout(500);
  ok("AS-2cs S2 fail: a forced click on the disabled Share stores nothing", copies(E.aid) === 0, copies(E.aid));
  const previewText = await blobText(r, String(await frame.getAttribute("src")));
  const disclaimer = String((await api("GET", `/front-office/people/${E.pid}/assessment/history?limit=1`)).body?.current?.[0]?.disclaimer?.text ?? "");
  ok("AS-2cs S3 fail (preview): the frame holds the PDF itself, naming the verdict in plain words and the disclaimer; nothing is stored",
    has(previewText, WORDS.LIKELY_ELIGIBLE) && !!disclaimer && has(previewText, disclaimer.slice(0, 60)) && copies(E.aid) === 0, previewText.slice(0, 200));
  // Round 3 I1: the dialog's own line names no outcome word (the staff screen's P-236 words differ from the client copy's); the copy's word is the PDF's.
  const line = (await dialog(r).locator("[data-share-preview-line]").innerText()).replace(/Client \S+ Sample/, "");   // the Sample name holds the word "eligible"
  ok("AS-2cs round 3 I1: the dialog's line names no outcome word, neither the panel's nor the copy's (the word is read from the PDF preview)",
    !!line && !/eligible|qualif/i.test(line) && !line.includes((await panel(r).locator("[data-assessment-card] [data-outcome]").first().innerText()).trim()), line);
  ok("AS-2cs challenge M1 (AG-3-41): the preview is audited (one \"assessment.previewed\" line, ids only)", audits("assessment.previewed", E.aid) >= 1 && audits("assessment.shared", E.aid) === 0);
  await axe(r, "the dialog, review held"); await shot(r, "dialog-review-held-1440");
  await dialog(r).getByLabel("Review note (optional)").fill("Checked the answers with the client (Sample).");
  await dialog(r).locator("[data-share-review]").click();
  await dialog(r).locator("[data-share-reviewed]").waitFor({ timeout: 15_000 });
  await frame.waitFor({ timeout: 30_000 }); await confirm.waitFor({ state: "visible" });
  for (const until = Date.now() + 15_000; !(await confirm.isEnabled()) && Date.now() < until;) await r.waitForTimeout(100);   // the preview is read again (breaker M1: Share waits for it)
  ok("AS-2cs S2 pass (AG-3-34): Mark reviewed in the dialog records the review with its note; \"Reviewed by … on …\" is shown and Share is enabled",
    /^Reviewed by .+ on .+: Checked the answers/.test(await dialog(r).locator("[data-share-reviewed]").innerText()) && await confirm.isEnabled()
    && sql(`select note from fo_assessment_review where assessment_id = '${E.aid}'`).startsWith("Checked the answers"));
  await frame.waitFor({ timeout: 30_000 });
  ok("AS-2cs challenge M2: after the review the preview is read again (its footer names the reviewer)", has(await blobText(r, String(await frame.getAttribute("src"))), "Reviewed by"));
  await axe(r, "the dialog, reviewed"); await shot(r, "dialog-reviewed-1440");
  await confirm.click();
  await dialog(r).waitFor({ state: "detached", timeout: 30_000 });
  const toast = await r.getByText("Client copy stored on", { exact: false }).first().innerText().catch(() => "");
  const doc = panel(r).locator("[data-share-document]");
  await doc.first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs S3 pass (W5 by screen, eligible): Share stores one copy, says \"Nothing was sent.\", and the copy is on the person's Documents list; one audit line",
    copies(E.aid) === 1 && /Nothing was sent\./.test(toast) && (await doc.count()) === 1 && audits("assessment.shared", E.aid) === 1 && sentToOurs() === outboxBefore, { copies: copies(E.aid), toast, docs: await doc.count() });
  const focusBack = await r.evaluate(() => document.activeElement?.hasAttribute("data-share-open") ?? false);
  ok("AS-2cs focus: after Share, focus returns to the card's Share with client button", focusBack);
  // Lead 40 (#5282): CI's browser is Playwright's Chrome Headless Shell, which has no PDF viewer: the tab Open opens gets
  // the stored PDF as a download and stays on about:blank. A browser with a viewer shows it at the blob: address. Either
  // way the bytes Open hands over are read, so the check is the same: the stored copy, from the person's Documents list.
  // Every listener is set before the click, and the first one that succeeds wins (a tab Chrome closes after its download
  // never ends the wait early).
  const fromDownload = (d: import("playwright").Download) => d.path().then((file) => ({ url: d.url(), file: file as string | null }));
  const onOpener = r.waitForEvent("download", { timeout: 20_000 }).then(fromDownload);
  const [popup] = await Promise.all([r.waitForEvent("popup", { timeout: 15_000 }), doc.first().locator("[data-share-document-open]").click()]);
  const got = await Promise.any([
    popup.waitForURL(/^blob:/, { timeout: 15_000 }).then(() => ({ url: popup.url(), file: null as string | null })),
    popup.waitForEvent("download", { timeout: 15_000 }).then(fromDownload), onOpener,
  ]).catch(() => ({ url: popup.isClosed() ? "closed" : popup.url(), file: null as string | null }));
  onOpener.catch(() => undefined);
  const stored = got.file ? textPdfLines(new Uint8Array(readFileSync(got.file))).join(" ").replace(/\s+/g, "")
    : got.url.startsWith("blob:") ? await blobText(popup, got.url) : "";
  ok("AS-2cs S3 pass: Open shows the stored copy: the verdict, the reviewer, each rule's official page, the disclaimer",
    has(stored, WORDS.LIKELY_ELIGIBLE) && has(stored, "Reviewed by") && has(stored, disclaimer.slice(0, 60)) && /https:\/\//.test(stored), { url: got.url, download: !!got.file, text: stored.slice(0, 200) });
  await popup.close().catch(() => undefined);
  await axe(r, "the panel with a stored copy"); await shot(r, "documents-1440");

  // The "not" profile: its copy names "Not eligible" and the failed rule as "Not met" (W5's second profile, by screen).
  const N = await assessed("not");
  await engage(N.lid); await api("POST", `/front-office/people/${N.pid}/assessment/${N.aid}/review`, {});
  await openLead(r, N.lid); await panel(r).locator("[data-share-open]").click(); await dialog(r).waitFor();
  await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  await dialog(r).locator("[data-share-confirm]").click(); await dialog(r).waitFor({ state: "detached", timeout: 30_000 });
  const nKey = sql(`select file_key from fo_assessment_share where assessment_id = '${N.aid}'`);
  const nItem = (await api("GET", `/front-office/people/${N.pid}/assessment/shares`)).body?.items?.[0];
  const nFile = nItem ? await fetch(`${BASE}/api/front-office/people/${N.pid}/assessment/shares/${nItem.id}/file`, { headers: { authorization: `Bearer ${tok.R}` } }) : null;
  const nText = nFile && nFile.ok ? textPdfLines(new Uint8Array(await nFile.arrayBuffer())).join(" ") : "";
  ok("AS-2cs S3 pass (W5 by screen, not eligible): the copy shared from the dialog names \"Not eligible\" and its failed rule as \"Not met\"",
    !!nKey && copies(N.aid) === 1 && has(nText.replace(/\s+/g, ""), WORDS.NOT_ELIGIBLE) && nText.includes("Not met"), { key: nKey, text: nText.slice(0, 200) });

  // ------------------------------------------------------------------------------------- S4: the run changed after the preview
  await openLead(r, E.lid); await panel(r).locator("[data-share-open]").click(); await dialog(r).waitFor();
  await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  const ov = await api("POST", `/front-office/people/${E.pid}/assessment/${E.aid}/override`, { consultant_label: "POSSIBLY_ELIGIBLE", reason: "A second look (Sample)." });
  await dialog(r).locator("[data-share-confirm]").click();
  await dialog(r).getByText("This assessment changed since the preview.").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs S4 fail (challenge M2): an override after the preview → Share stores nothing and says \"This assessment changed since the preview.\"",
    ov.status === 201 && copies(E.aid) === 1 && (await dialog(r).getByText("This assessment changed since the preview.").count()) === 1, { override: ov.status, copies: copies(E.aid) });
  await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  await dialog(r).locator("[data-share-confirm]").click(); await dialog(r).waitFor({ state: "detached", timeout: 30_000 });
  ok("AS-2cs S4 pass: Share again stores the new copy (the consultant's outcome)", await waitFor(() => copies(E.aid) === 2) && sql(`select detail->>'outcomeShown_after' from audit_event where action = 'assessment.shared' and detail->>'assessmentId' = '${E.aid}' order by at desc limit 1`) === "POSSIBLY_ELIGIBLE");

  // ------------------------------------------------------------------------------------- S5: a role without the share key
  const o = await pageAs(tok.O); let previews = 0;
  o.on("request", (q) => { if (/\/share\/preview$/.test(new URL(q.url()).pathname)) previews++; });
  await openLead(o, E.lid);
  ok("AS-2cs S5 fail: a Case Officer (no share key) sees no Share with client button and asks for no preview", (await panel(o).locator("[data-share-open]").count()) === 0 && previews === 0);
  const neutralO = await assessed("eligible");
  await openLead(o, neutralO.lid);
  ok("AS-2cs S5 fail: on a neutral lead a Case Officer sees no button and no engage line", (await panel(o).locator("[data-share-open], [data-share-engage-line]").count()) === 0);
  ok("AS-2cs S5: the Case Officer still sees the person's Documents list (view key)", (await openLead(o, E.lid), await panel(o).locator("[data-share-document]").count()) === 2);
  await o.context().close();

  // ------------------------------------------------------------------------------------- S6: double click; the setting off
  const D = await assessed("eligible"); await engage(D.lid); await api("POST", `/front-office/people/${D.pid}/assessment/${D.aid}/review`, {});
  await openLead(r, D.lid); await panel(r).locator("[data-share-open]").click(); await dialog(r).waitFor();
  await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  await dialog(r).locator("[data-share-confirm]").dblclick(); await dialog(r).waitFor({ state: "detached", timeout: 30_000 });
  await r.waitForTimeout(1_000);
  ok("AS-2cs S6 fail (challenge m2): a double click on Share stores one copy", copies(D.aid) === 1, copies(D.aid));
  await writeSetting(db, { firmId: A, key: REVIEW_BEFORE_SHARING.key, value: false, by: "seed:AS-2cs-test", workspaceId: WS, reason: "AS-2cs test: setting off" });
  const U = await assessed("eligible"); await engage(U.lid);
  await openLead(r, U.lid); await panel(r).locator("[data-share-open]").click(); await dialog(r).waitFor();
  await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  const unreviewed = await dialog(r).locator("[data-share-unreviewed]").innerText().catch(() => "");
  const uPreview = await blobText(r, String(await dialog(r).locator("[data-share-preview]").getAttribute("src")));
  await dialog(r).locator("[data-share-confirm]").click(); await dialog(r).waitFor({ state: "detached", timeout: 30_000 });
  ok("AS-2cs S6 pass: with \"Review before sharing\" off, the dialog says \"Not reviewed…\" and an unreviewed run is shared",
    unreviewed.startsWith("Not reviewed. Your firm allows sharing before review") && await waitFor(() => copies(U.aid) === 1), { unreviewed, copies: copies(U.aid) });
  // Review I1: the preview is the copy stored, line for line, but the day it was made (same day here) and the run's random file key.
  const uItem = (await api("GET", `/front-office/people/${U.pid}/assessment/shares`)).body?.items?.[0];
  const uRes = uItem ? await fetch(`${BASE}/api/front-office/people/${U.pid}/assessment/shares/${uItem.id}/file`, { headers: { authorization: `Bearer ${tok.R}` } }) : null;
  const uStored = uRes && uRes.ok ? textPdfLines(new Uint8Array(await uRes.arrayBuffer())).join(" ").replace(/\s+/g, "") : "";
  ok("AS-2cs review I1: with the setting off, the preview is the stored copy (the same text, \"not reviewed (the firm's setting allows sharing before review)\" in both)",
    !!uStored && uPreview === uStored && has(uStored, "the firm's setting allows sharing before review"), { preview: uPreview.slice(-300), stored: uStored.slice(-300) });
  await writeSetting(db, { firmId: A, key: REVIEW_BEFORE_SHARING.key, value: true, by: "seed:AS-2cs-test", workspaceId: WS, reason: "AS-2cs test: setting back on" });

  // ------------------------------------------------------------------------------------- breaker M1, M2
  const M = await assessed("eligible"); await engage(M.lid); await api("POST", `/front-office/people/${M.pid}/assessment/${M.aid}/review`, {});
  await r.route(/\/share\/preview$/, (rt) => rt.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Server error", detail: "The preview could not be made (test)." }) }));
  await openLead(r, M.lid); await panel(r).locator("[data-share-open]").click(); await dialog(r).waitFor();
  await dialog(r).getByText("The preview could not be made (test).").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const m1Disabled = await dialog(r).locator("[data-share-confirm]").isDisabled();
  await dialog(r).locator("[data-share-confirm]").click({ force: true }).catch(() => undefined); await r.waitForTimeout(500);
  ok("AS-2cs breaker M1 fail: a preview that failed holds Share (disabled, a forced click stores nothing)", m1Disabled && copies(M.aid) === 0, { m1Disabled, copies: copies(M.aid) });
  await r.unroute(/\/share\/preview$/);
  await dialog(r).getByRole("button", { name: "Try again" }).click(); await dialog(r).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
  ok("AS-2cs breaker M1 pass: Try again loads the preview and Share is enabled", await dialog(r).locator("[data-share-confirm]").isEnabled());
  const again = await api("POST", `/front-office/people/${M.pid}/assessment/run`, { release_ids: [REL], reason: "A newer run by another consultant (Sample)." });
  // The page learns of the newer run when Share reads the run again (challenge M2), or when the history reloads.
  await dialog(r).locator("[data-share-confirm]").click();
  await dialog(r).getByText("This run is no longer the current one.").waitFor({ timeout: 20_000 }).catch(() => undefined);
  ok("AS-2cs breaker M2 fail: a newer run while the dialog is open → the dialog stays, says \"This run is no longer the current one.\", Share held, nothing stored",
    again.status === 201 && await dialog(r).isVisible() && (await dialog(r).getByText("This run is no longer the current one.").count()) === 1 && await dialog(r).locator("[data-share-confirm]").isDisabled() && copies(M.aid) === 0,
    { again: again.status, copies: copies(M.aid) });
  await dialog(r).getByRole("button", { name: "Cancel" }).click(); await dialog(r).waitFor({ state: "detached" });
  const mNew = String(again.body?.assessments?.[0]?.id ?? "");
  ok("AS-2cs breaker M2 pass: the current card's Share with client opens on the newer run", (await panel(r).locator("[data-share-open]").count()) === 1 && !!mNew && mNew !== M.aid);

  // ------------------------------------------------------------------------------------- fresh review I1, I2
  await r.route(/\/assessment\/shares$/, (rt) => rt.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Server error", detail: "The client copies could not be read (test)." }) }));
  await r.goto(`${BASE}/front-office/leads/${E.lid}`); await panel(r).locator("[data-assessment-card]").first().waitFor({ timeout: 30_000 });
  await panel(r).getByText("The client copies could not be read (test).").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs fresh review I1 fail: the client copies read answers 500 → the panel says so in the server's words, with Try again (no silent loss of the button and the list)",
    (await panel(r).getByText("The client copies could not be read (test).").count()) === 1 && (await panel(r).locator("[data-share-standing-retry]").count()) === 1);
  await r.unroute(/\/assessment\/shares$/);
  await panel(r).locator("[data-share-standing-retry]").click();
  await panel(r).locator("[data-share-document]").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("AS-2cs fresh review I1 pass: Try again brings back Share with client and the Documents list", (await panel(r).locator("[data-share-open]").count()) === 1 && (await panel(r).locator("[data-share-document]").count()) > 0);
  const errsBefore = errors.length;
  await r.route(/\/shares\/[^/]+\/file$/, (rt) => rt.abort("internetdisconnected"));
  const [blank] = await Promise.all([r.waitForEvent("popup", { timeout: 15_000 }), panel(r).locator("[data-share-document-open]").first().click()]);
  await panel(r).getByText("Could not reach the server.", { exact: false }).waitFor({ timeout: 15_000 }).catch(() => undefined);
  await r.waitForTimeout(500);
  ok("AS-2cs fresh review I2 fail: Open with the network cut → no page error, the blank tab is closed, the notice says the server could not be reached",
    errors.length === errsBefore && blank.isClosed() && (await panel(r).getByText("Could not reach the server.", { exact: false }).count()) === 1, { errors: errors.slice(errsBefore), closed: blank.isClosed() });
  await r.unroute(/\/shares\/[^/]+\/file$/);

  // ------------------------------------------------------------------------------------- S7: the routes' own refusals
  const eItem = (await api("GET", `/front-office/people/${E.pid}/assessment/shares`)).body?.items?.[0];
  const cross = await api("GET", `/front-office/people/${U.pid}/assessment/shares/${eItem?.id}/file`);
  const own = await api("GET", `/front-office/people/${E.pid}/assessment/shares/${eItem?.id}/file`);
  ok("AS-2cs S7 (challenge B1): another person's copy under this person's path → 404 | the person's own → the PDF", cross.status === 404 && own.status === 200 && own.type.startsWith("application/pdf"), { cross: cross.status, own: [own.status, own.type] });
  const neutral = await api("GET", `/front-office/people/${neutralO.pid}/assessment/${neutralO.aid}/share/preview`);
  const officer = await api("GET", `/front-office/people/${E.pid}/assessment/${E.aid}/share/preview`, undefined, tok.O);
  const standing = await api("GET", `/front-office/people/${neutralO.pid}/assessment/shares`);
  ok("AS-2cs S7: a preview on a neutral lead → 409 ENGAGE_FIRST; a Case Officer's preview → 403; the neutral lead's standing says can_share false",
    neutral.status === 409 && neutral.body?.code === "ENGAGE_FIRST" && officer.status === 403 && standing.body?.can_share === false, { neutral: [neutral.status, neutral.body?.code], officer: officer.status, standing: standing.body });

  // AG02-D9(3) (AG-03 v1.5 §3.11; Lead 33): the result is never shown to a lead or prospect (web form, booking page,
  // automatic message); only a consultant's deliberate, reviewed share after Engage. Nothing was sent by any share above,
  // and without a staff sign-in the copies, a stored copy and a preview are all refused.
  const anon = async (path: string) => (await fetch(`${BASE}/api${path}`)).status;
  const anonList = await anon(`/front-office/people/${E.pid}/assessment/shares`), anonFile = await anon(`/front-office/people/${E.pid}/assessment/shares/${eItem?.id}/file`), anonPreview = await anon(`/front-office/people/${E.pid}/assessment/${E.aid}/share/preview`);
  ok("AS-2cs AG02-D9(3) fail: the person never sees the result: no message was sent by any share, and without a staff sign-in the copies list, the stored file and the preview are refused (401)",
    sentToOurs() === outboxBefore && [anonList, anonFile, anonPreview].every((x) => x === 401), { sent: sentToOurs() - outboxBefore, anonList, anonFile, anonPreview });
  // The judge itself (NIGHTLY-RED-1218): a row to one of this run's people counts (by address, by the person, by the lead);
  // a seed email to someone else does not. Rows given as values, so the outbox is never written by the check.
  const judge = (address: string, subject: string | null) => Number(sql(`select count(*) from (values ('${address}', ${subject ? `'${subject}'::uuid` : "null::uuid"})) v(address, subject_id) where ${OURS}`));
  ok("AS-2cs AG02-D9(3) judge: a message to this run's person counts (by address, by the person, by the lead); the copy's own seed email to anyone else does not",
    judge(`as2cs-eligible-${tag}-0@example.com`, null) === 1 && judge("other@example.com", E.pid) === 1 && judge("other@example.com", E.lid) === 1 && judge("host@sample-firm.example", null) === 0 && judge("person@example.com", null) === 0,
    [judge(`as2cs-eligible-${tag}-0@example.com`, null), judge("other@example.com", E.pid), judge("other@example.com", E.lid), judge("host@sample-firm.example", null), judge("person@example.com", null)]);

  // ------------------------------------------------------------------------------------- keyboard only, widths, axe
  for (const w of [1024, 1440]) {
    const K = await assessed("eligible"); await engage(K.lid);
    const q = await pageAs(tok.R, w); await openLead(q, K.lid);
    await panel(q).locator("[data-share-open]").focus(); await q.keyboard.press("Enter"); await dialog(q).waitFor();
    await dialog(q).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
    const tabTo = async (attr: string) => { for (let i = 0; i < 40; i++) { if (await q.evaluate((a) => document.activeElement?.hasAttribute(a) ?? false, attr)) return true; await q.keyboard.press("Tab"); } return false; };
    const onReview = await tabTo("data-share-review"); await q.keyboard.press("Enter");
    await dialog(q).locator("[data-share-reviewed]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    await dialog(q).locator("[data-share-preview]").waitFor({ timeout: 30_000 });
    const onShare = await tabTo("data-share-confirm"); await q.keyboard.press("Enter");
    await dialog(q).waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
    const back = await q.evaluate(() => document.activeElement?.hasAttribute("data-share-open") ?? false);
    ok(`AS-2cs ${w} px keyboard only: Enter opens the dialog, Tab to Mark reviewed, Enter, Tab to Share, Enter → one copy; focus returns to Share with client`,
      onReview && onShare && await waitFor(() => copies(K.aid) === 1) && back, { onReview, onShare, copies: copies(K.aid), back });
    await q.context().close();
  }
  for (const w of [375, 1024, 1440]) {
    const p = await pageAs(tok.R, w); await openLead(p, E.lid);
    const pageWide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await panel(p).locator("[data-share-open]").click(); await dialog(p).waitFor(); await dialog(p).locator("[data-share-preview-open]").waitFor({ timeout: 30_000 });
    // Breaker m8: below 640 px no PDF frame (a phone draws none), only the link; above it, the frame.
    ok(`AS-2cs ${w} px: the PDF frame ${w < 640 ? "is not drawn (the link is)" : "is drawn"}`, (await dialog(p).locator("[data-share-preview]").isVisible()) === (w >= 640));
    const dialogWide = await dialog(p).evaluate((d) => d.scrollWidth - d.clientWidth);
    ok(`AS-2cs ${w} px: no sideways scroll on the page or in the dialog`, pageWide <= 0 && dialogWide <= 0, { pageWide, dialogWide });
    await axe(p, `the dialog at ${w} px`); await shot(p, `dialog-${w}`);
    await p.context().close();
  }
  ok("AS-2cs: no page error in any browser walk", errors.length === 0, errors);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
