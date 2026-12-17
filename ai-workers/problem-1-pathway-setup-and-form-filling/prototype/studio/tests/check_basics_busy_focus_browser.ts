// BASICS-SWEEP-FORMS (keyboard focus lost; product/qa/basics-sweep/forms.md row F1): a busy Button is disabled, so the
// browser dropped its focus to the page body and a keyboard user started again from the top after every save. Walked
// by keyboard on the client page's notes (Tab to Add note, Enter): after the note is added the focus is back on Add
// note, not on the body; the note is stored once (no double add). Each a pass and a fail; setup by API (opening a case
// makes its case client), as check_csnt1n_person_note_browser.ts. No model call, US$0, never :4400.
//   zsh studio/tools/isolated.sh busyfocus 4462 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx studio/tests/check_basics_busy_focus_browser.ts 4462 xr_studio_busyfocus [shots-dir]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4462), DB = process.argv[3] ?? "xr_studio_busyfocus", SHOTS = process.argv[4] ?? "", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other API checks
type Res = { status: number; body: any };
const call = async (method: string, path: string, json?: unknown, o: { token?: string; actor?: string } = {}): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(o.actor ? { "x-actor": o.actor } : {}), ...(o.token ? { authorization: `Bearer ${o.token}` } : {}) }, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await r.text();
  return { status: r.status, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null };
};
const run = Date.now().toString(36);

try {
  if (sql("select count(*) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'") === "0") {
    const l = await call("POST", "/demo/load", { sample: "configured" }, { actor: "user-A" });
    ok("setup: the configured checkpoint loads", l.status < 300, l.status);
  }
  const vv = sql("select id from combination where combination_key = 'vv.single'");
  const token = (await call("POST", "/platform/session/local", { firmKey: "sample-firm", email: "representative@sample-firm.example.com", secondStep: true })).body?.token as string;
  const caseId = (await call("POST", "/runtime/cases", { combinationId: vv, reference: `BUSYF-${run}`, clientActor: "user-P", principal: { displayName: `Sample Person ${run}` }, representative: "user-R", caseOfficers: ["user-O"] }, { actor: "user-O" })).body?.id as string;
  const client = caseId ? sql(`select coalesce(client_id::text, '') from runtime_case where id = '${caseId}'`) : "";
  ok("setup: the Owner signs in and a case client exists", !!token && !!client, { token: !!token, client });
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_000_000 })); }, token);
    const p = await ctx.newPage(); const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(`${BASE}/clients/${client}`);
    const box = p.locator("[data-client-notes] [data-note-text]"); await box.waitFor({ timeout: 60000 });
    const note = `Keyboard note ${run}`;
    const active = () => p.evaluate(() => { const a = document.activeElement; return a === document.body || !a ? "BODY" : a.hasAttribute("data-note-add") ? "ADD" : `${a.tagName} ${(a.textContent ?? "").slice(0, 30)}`; });
    await box.focus(); await p.keyboard.type(note);
    // Tab from the box to Add note (the Mark-for-the-client tick may sit between them).
    for (let i = 0; i < 4 && (await active()) !== "ADD"; i++) await p.keyboard.press("Tab");
    ok("F1 setup: the keyboard reaches Add note from the note box", (await active()) === "ADD", await active());
    await p.keyboard.press("Enter");
    await p.locator("[data-client-notes] [data-note]", { hasText: note }).waitFor({ timeout: 30000 });
    await p.locator("[data-note-add]:not([aria-busy])").waitFor({ timeout: 30000 });
    await p.waitForTimeout(300);   // the browser's focus fix-up runs at its next rendering step
    const after = await active();
    ok("F1 fail (before the fix): after Add note by keyboard the focus is not dropped to the page body", after !== "BODY", after);
    ok("F1 pass: the focus is back on Add note, so Tab goes on from where the person was", after === "ADD", after);
    ok("F1 pass: the note is stored once (one Enter, one note)", sql(`select count(*) from case_note where case_client_id = '${client}' and text = '${note}'`) === "1");
    if (SHOTS) await p.screenshot({ path: join(SHOTS, "busy-focus-after-add-note-1440.png") });
    // A busy button that is gone or disabled afterwards does not grab the focus: an empty box keeps Add note's own words.
    await p.keyboard.press("Enter");
    await p.waitForTimeout(500);
    ok("F1 pass: Enter on Add note with an empty box says so in words and adds nothing", (await p.locator("[data-client-notes]").innerText()).includes("Write the note first.") && sql(`select count(*) from case_note where case_client_id = '${client}'`) === "1");
    ok("F1 pass: no page error", errors.length === 0, errors);
    await ctx.close();
  } finally { await browser.close(); }
} catch (e) { ok("the check ran to the end", false, String(e)); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
