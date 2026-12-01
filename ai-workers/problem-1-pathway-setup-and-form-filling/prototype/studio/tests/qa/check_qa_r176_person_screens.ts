// qa after-merge 29 Nov (R1.76, map row 76 "Notes; one timeline per record", after CS-NT1t #3829): the person's side of the
// row by screens, on an isolated copy. Each a pass and a fail case:
//   S1 the client page shows the person's Timeline: their own note, a note on their case with the case number, and a
//      non-English, long note shown whole on "Show all of it"; at 400, 1024 and 1440 px, no sideways scroll, no page error;
//   S2 the Timeline region is reached by keyboard (Tab) and "Show older" / the end line is there;
//   S3 firm B's Owner opening firm A's client page sees no line of A's person (the walls, by screens);
//   S4 "Staff add a note to ... a person" by screens: the client page offers a way to write a note on the person.
//      FAILS on main d27ff73d0 (QA-472, narrowed 29 Nov): the route POST /api/runtime/clients/:id/notes exists (CS-NT1
//      part 3) but no screen writes it; the case page writes case notes only. Passes when a person-note writer ships.
// Setup is by API (opening cases and seeding notes is not what is tested here). US$0, no model call, never :4400.
//   zsh studio/tools/isolated.sh qa_r176 4473 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && trap 'zsh studio/tools/isolated.sh qa_r176 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r176_person_screens.ts 4473 xr_studio_qa_r176 [shots-dir]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4473), DB = process.argv[3] ?? "xr_studio_qa_r176", SHOTS = process.argv[4] ?? "";
const BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other API checks
const call = async (method: string, path: string, json?: unknown, token?: string, actor = "user-A"): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : { "x-actor": actor }) }, body: json === undefined ? undefined : JSON.stringify(json) });
  const t = await r.text();
  return { status: r.status, body: t ? (() => { try { return JSON.parse(t); } catch { return t; } })() : null };
};
const signIn = async (firmKey: string, email: string) => (await call("POST", "/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string;
const run = Date.now().toString(36);

try {
  if (sql("select count(*) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'") === "0")
    ok("setup: the configured checkpoint loads", (await call("POST", "/demo/load", { sample: "configured" })).status < 300);
  const vv = sql("select id from combination where combination_key = 'vv.single'");
  const tA = await signIn("sample-firm", "representative@sample-firm.example.com");
  const tB = await signIn("sample-solo", sql("select s.email from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where f.key = 'sample-solo' and g.role = 'OWNER' limit 1"));
  const opened = await call("POST", "/runtime/cases", { combinationId: vv, reference: `QA176-${run}`, clientActor: "user-P", principal: { displayName: `Sample Person ${run}` }, representative: "user-R", caseOfficers: ["user-O"] }, undefined, "user-O");
  const A1 = opened.body?.id as string | undefined;
  const P = A1 ? sql(`select client_id from runtime_case where id = '${A1}'`) : "";
  const caseNo = A1 ? sql(`select case_number from runtime_case where id = '${A1}'`) : "";
  const long = `नमस्ते ${run} — 客户来电，确认护照已续签。 ` + "Long line of words for the timeline. ".repeat(12) + `END-${run}`;
  const n1 = await call("POST", `/runtime/clients/${P}/notes`, { text: `Person note ${run}` }, tA);
  const n2 = await call("POST", `/runtime/cases/${A1}/notes`, { text: `Case note ${run}` }, tA);
  const n3 = await call("POST", `/runtime/clients/${P}/notes`, { text: long }, tA);
  ok("setup: firm A's case and person, two person notes and one case note (201), both firms signed in", !!tA && !!tB && !!P && [n1, n2, n3].every((n) => n.status === 201), { open: opened.status, notes: [n1.status, n2.status, n3.status] });

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    for (const width of [400, 1024, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_000_000 })); localStorage.setItem("xr-actor", "user-R"); }, tA);
      const pg = await ctx.newPage(); const errors: string[] = []; pg.on("pageerror", (e) => errors.push(String(e)));
      await pg.goto(`${BASE}/clients/${P}`);
      const tl = pg.locator("[data-client-timeline]");
      await tl.locator("[data-timeline-line]").first().waitFor({ timeout: 60000 }).catch(() => undefined);
      const text = await tl.innerText().catch(() => "");
      ok(`S1 ${width}px: the client page's Timeline shows the person's note and their case's note with its case number`, text.includes(`Person note ${run}`) && text.includes(`Case note ${run}`) && !!caseNo && text.includes(caseNo), text.slice(0, 300));
      const more = tl.locator("[data-timeline-show-more]").first();
      if (await more.count()) await more.click();
      ok(`S1 ${width}px: the non-English long note shows whole after "Show all of it" (Hindi, Chinese, its last word)`, (await tl.innerText()).includes(`END-${run}`) && (await tl.innerText()).includes("नमस्ते") && (await tl.innerText()).includes("护照"));
      const sideways = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`S1 fail ${width}px: no sideways scroll and no page error`, sideways <= 1 && !errors.length, { sideways, errors });
      if (SHOTS) await pg.screenshot({ path: `${SHOTS}/r176-client-timeline-${width}.png`, fullPage: true });
      if (width === 1024) {
        let reached = false;
        for (let i = 0; i < 80 && !reached; i++) { await pg.keyboard.press("Tab"); reached = await pg.evaluate(() => document.activeElement?.getAttribute("aria-label") === "Timeline lines" && !!document.activeElement?.closest("[data-client-timeline]")); }
        ok("S2: the Timeline's lines are reached by keyboard (Tab)", reached);
        ok("S2: the Timeline ends with Show older or its end line", (await tl.locator("[data-timeline-older], [data-timeline-end]").count()) === 1);
        const writer = pg.locator("[data-client-timeline], main").locator("textarea, [data-note-writer], [data-client-note-writer]");
        ok("S4 (QA-472): the client page offers a way to write a note on the person (fails today: route only, no screen)", (await writer.count()) > 0, { textareas: await writer.count() });
      }
      await ctx.close();
    }
    const ctxB = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    await ctxB.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_000_000 })); }, tB);
    const pb = await ctxB.newPage();
    await pb.goto(`${BASE}/clients/${P}`);
    await pb.waitForTimeout(4000);
    const bt = await pb.locator("body").innerText();
    ok("S3 fail: firm B's Owner on firm A's client page sees none of A's person's lines", !bt.includes(`Person note ${run}`) && !bt.includes(`Case note ${run}`), bt.slice(0, 200));
    if (SHOTS) await pb.screenshot({ path: `${SHOTS}/r176-firm-b-on-a-client.png` });
    await ctxB.close();
  } finally { await browser.close(); }
} catch (e) { ok("no error during the check", false, String(e)); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
