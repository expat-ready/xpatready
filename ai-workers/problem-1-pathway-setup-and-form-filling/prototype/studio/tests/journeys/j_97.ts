// J-97 (map row 97, R1.97: "Tamper-evident audit chain"): the row's journey for the nightly walks (NF-1: the nightly
// listed R1.97 as Works with no j_97.ts, "no journey", P-405; qa's question 1 in qa/reports/2026-12-07-capability-R1.97.md).
// It adds no feature: it walks the row's Done when ("Each line holds the hash of the one before; a changed or removed line
// is detected by the check; the daily export lands in S3 Object Lock in ca-central-1") where a person meets it, My account ›
// Trust › Verify now (IR-8, P-937), on an isolated copy (own database and port, never :4400), in a real browser against the
// real routes. Two firms of our own, not Sample firms (a Sample firm gets the Sample-chain words, SAMPLE_CHAIN_FIRMS):
//   W1 firm F's Owner opens My account › Trust from the menu; the chain card is there;
//   W2 Verify now on the untouched chain: "No break found in n lines read", n = the firm's lines on its own chain;
//   W3 one of firm F's lines is changed underneath (on the copy, as the database owner with the triggers off: what an
//      attacker with database access could do); after the page's own one-minute wait, Verify now says Needs attention,
//      "A line no longer matches, from line 2", and shows nothing of the line's content;
//   W4 firm G's Owner: one of G's lines is removed underneath; Verify now says Needs attention from line 2;
//   W5 the Activity log link on the chain card opens the firm's Activity log.
//   DW1 "each line holds the hash of the one before": on firm F's untouched chain, every line's prev_hash is the entry_hash
//   of the line before (the first's is 32 zero bytes) and entry_hash = SHA-256(prev_hash || the line's canonical form,
//   aud_event_canonical); its NR line runs the same judge on a stand-in chain with one line left out and must fail (P-606).
// Clause 3 (the daily export in S3 Object Lock, ca-central-1) is not reachable from a local copy (no AWS call, US$0): the
// walk prints a NOTE naming its proofs (check_qa844_chain_anchor.ts on the fake archive; qa's staging and live-lock evidence).
// Sample values only; live AI off, US$0, no model call. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j97 4797 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j97 4797 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_97.ts j97 4797
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { openFromHub } from "../lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j97", Number(process.argv[3] ?? 4797)];
if (PORT === 4400) { console.error("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-97", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]!.trim();
const run = Date.now().toString(36);

// ------------------------------------------------------------------------------------------------ setup: two firms of our own (Sample values)
const ws = sql(`insert into workspace (id, key, label) values (gen_random_uuid(), 'j97-${run}', 'J-97 walk lines') returning id`);
const firm = (tag: string) => {
  const id = sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values (gen_random_uuid(), 'j97-${tag}-${run}', 'J-97 firm ${tag.toUpperCase()} (Sample)', 'CA', 'ACTIVE', 'owner@j97-${tag}.example.com', now()) returning id`);
  const staff = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${id}', 'owner.${run}@j97-${tag}.example.com', 'Owner ${tag.toUpperCase()} (Sample)', 'j97-${tag}-owner-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${id}', '${staff}', 'OWNER', 'seed:j97')`);
  for (let i = 1; i <= 3; i++) sql(`insert into audit_event (id, workspace_id, at, actor, action, entity, entity_key, summary, firm_id) values (gen_random_uuid(), '${ws}', now(), 'staff:j97', 'platform.setting.change', 'platform_firm_setting', 'k${i}', 'J-97 private summary ${tag}${i}', '${id}') returning id`);
  return { id, key: `j97-${tag}-${run}`, actor: `j97-${tag}-owner-${run}` };
};
const F = firm("f"), G = firm("g");
const signIn = async (f: { key: string; actor: string }) => ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: f.key, actorId: f.actor, secondStep: true }) })).json()) as { token?: string }).token ?? "";
const [tF, tG] = [await signIn(F), await signIn(G)];
if (!tF || !tG) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const linesOf = (firmId: string) => Number(sql(`select count(*) from audit_event where chain_key = '${firmId}'`));
ok("J-97 setup: two firms of our own, each with its Owner signed in and lines on its own chain (chain key = the firm)", linesOf(F.id) >= 3 && linesOf(G.id) >= 3, { F: linesOf(F.id), G: linesOf(G.id) });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const pageFor = async (tok: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(String(e))); return q;
};
const shot = (q: Page, name: string) => q.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (q: Page, name: string) => { const r = await new AxeBuilder({ page: q }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-97 ${name}: axe finds no serious or critical WCAG A/AA finding`, !r.violations.some((v) => v.impact === "serious" || v.impact === "critical"), r.violations.map((v) => `${v.id}: ${v.nodes.length}`)); };
/** Press Verify now once the page lets the person (the page's own one-minute wait, P-937), and read the answer. The
 *  page's first live read is let in first (review r1 I1: a live read sent before the press and answered after it hides
 *  the press's answer, trust-page.tsx:55, a Pre-existing finding for its own row); if the answer is still hidden, the
 *  person presses once more, as a person would: the server answers 429 and the page re-reads the stored answer. */
const verifyNow = async (q: Page, want: string) => {
  await q.locator("[data-trust-walled], [data-trust-live-failed], [data-trust-region]").first().waitFor({ timeout: 30_000 });
  await q.waitForLoadState("networkidle");
  const btn = q.locator("[data-trust-verify]"), res = q.locator(`[data-trust-verify-result="${want}"]`);
  const enabled = () => q.waitForFunction(() => !(document.querySelector("[data-trust-verify]") as HTMLButtonElement | null)?.disabled, undefined, { timeout: 90_000 });
  await enabled(); await btn.click();
  if (!(await res.waitFor({ timeout: 15_000 }).then(() => true, () => false))) {
    console.log(`NOTE  J-97 Verify now: the answer "${want}" was hidden by a live read; pressed once more (Pre-existing, trust-page.tsx:55)`);
    await enabled(); await btn.click();
    await res.waitFor({ timeout: 30_000 });
  }
  return res.innerText();
};

try {
  // ---------------------------------------------------------------------------------------------- W1 My account › Trust
  const p = await pageFor(tF);
  await p.goto(`${BASE}/account`);
  await openFromHub(p, "/platform/trust");   // ADOPT-13: Settings in the side menu, then Trust on the hub
  await p.locator("[data-trust-page]").waitFor({ timeout: 30_000 }); await p.locator("[data-trust-verify]").waitFor({ timeout: 30_000 });
  ok("J-97 W1: firm F's Owner opens My account › Trust from the menu; the chain card offers Verify now", p.url().endsWith("/platform/trust") && (await p.locator("#trust-chain").count()) === 1);
  await shot(p, "W1-trust"); await axe(p, "W1 the Trust page");

  // ---------------------------------------------------------------------------------------------- W2 Verify now, untouched
  const n = linesOf(F.id);
  const w2 = await verifyNow(p, "no-break");
  ok(`J-97 W2: Verify now on the untouched chain says "No break found in ${n} lines read" (every line of the firm's own chain)`, w2.includes(`No break found in ${n.toLocaleString("en-CA")} lines read`), w2);
  await shot(p, "W2-no-break");

  // DW1: each line holds the hash of the one before (read underneath, before W3 changes anything)
  type L = { seq: number; prev: string; entry: string; canon: string };
  const chain: L[] = rawSql(`select seq || '|' || encode(prev_hash, 'hex') || '|' || encode(entry_hash, 'hex') || '|' || encode(convert_to(aud_event_canonical(e), 'UTF8'), 'hex') from audit_event e where chain_key = '${F.id}' order by seq`)
    .split("\n").map((l) => l.replace(/\s+/g, "")).filter(Boolean).map((l) => { const [seq, prev, entry, canon] = l.split("|"); return { seq: Number(seq), prev: prev!, entry: entry!, canon: canon! }; });
  const dw1 = (ls: L[]) => ls.length > 1 && ls.every((l, i) => l.prev === (i === 0 ? "0".repeat(64) : ls[i - 1]!.entry)
    && l.entry === createHash("sha256").update(Buffer.concat([Buffer.from(l.prev, "hex"), Buffer.from(l.canon, "hex")])).digest("hex"));
  ok(`J-97 DW1: each of firm F's ${chain.length} lines holds the hash of the one before (the first's is zero), and its own hash is SHA-256(prev_hash || its canonical form)`, chain.length === n && dw1(chain), { n, got: chain.length });
  ok("J-97 DW1 NR: the same judge fails on a stand-in chain with one line left out", !dw1(chain.filter((l) => l.seq !== 2)));

  // ---------------------------------------------------------------------------------------------- W3 a changed line is found
  rawSql(`set session_replication_role = replica; update audit_event set summary = 'J-97 altered line' where chain_key = '${F.id}' and seq = 2`);
  const w3 = await verifyNow(p, "mismatch");
  const pageText = await p.locator("main").innerText();
  ok("J-97 W3: one line changed underneath: after the page's one-minute wait, Verify now says Needs attention, \"A line no longer matches, from line 2\"", w3.includes("Needs attention") && w3.includes("A line no longer matches, from line 2"), w3);
  ok("J-97 W3: nothing of a line's content is shown (neither the changed nor the original summary)", !pageText.includes("J-97 altered line") && !pageText.includes("J-97 private summary"));
  await shot(p, "W3-changed-line"); await axe(p, "W3 Needs attention");

  // ---------------------------------------------------------------------------------------------- W4 a removed line is found
  const g = await pageFor(tG);
  await g.goto(`${BASE}/platform/trust`); await g.locator("[data-trust-verify]").waitFor({ timeout: 30_000 });
  rawSql(`set session_replication_role = replica; delete from audit_event where chain_key = '${G.id}' and seq = 2`);
  const w4 = await verifyNow(g, "mismatch");
  ok("J-97 W4: one of firm G's lines removed underneath: Verify now says Needs attention from line 2", w4.includes("Needs attention") && w4.includes("A line no longer matches, from line 2"), w4);
  await shot(g, "W4-removed-line");

  // ---------------------------------------------------------------------------------------------- W5 the Activity log
  await p.locator('[data-trust-link="activity-log"]').click();
  await p.waitForURL(/\/platform\/activity-log/, { timeout: 15_000 }); await p.waitForLoadState("networkidle").catch(() => undefined);
  ok("J-97 W5: the chain card's \"Open the activity log\" opens the firm's Activity log", (await p.locator("main").count()) === 1 && (await p.locator("[data-route-error], [data-error-page]").count()) === 0);   // copy audit C-1 rows 26-27: the error states by their markers, not their words
  await shot(p, "W5-activity-log");
  console.log("NOTE  J-97 clause 3 (the daily export lands in S3 Object Lock in ca-central-1) needs AWS, not reachable from a local copy (US$0): proven by check_qa844_chain_anchor.ts (anchor on the fake write-once archive) and qa's evidence qa/evidence/2026-12-07-R1.97-staging-archive-proof.md, qa/evidence/2026-12-05-R1.97-object-lock-live-proof.md");
  ok("J-97: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  ok("J-97 walk ran to its end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
