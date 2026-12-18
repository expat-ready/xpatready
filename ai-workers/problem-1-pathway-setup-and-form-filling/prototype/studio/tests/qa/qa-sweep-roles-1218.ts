// QA-SWEEP-ROLES (R1.80, qa, 18 Dec): every filmed screen (product/design/demo-script-2026-12.md "## Scenes") opened in each
// sign-in state: the Owner, each staff role, another firm's Owner, a client (their own link), a picker person (the /sign-in
// stand-in), signed out, after Sign out, and an expired session (browser clock and server-revoked token). For each it
// records where the person lands, the heading, the first words, the buttons offered, every /api answer's status and a
// shot. Read-only on the screens: it opens and reads, it never clicks an action (Sign out and the client's own-link sign-in
// apart). Run against an isolated golden copy (tools/isolated.sh + tools/demo-golden.sh); never :4400.
// Usage: npx tsx tests/qa/qa-sweep-roles-1218.ts <port> <out-dir>
import { chromium, type Browser, type Page, type Response } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { askedOnce } from "../demo/scene-screens";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = process.argv[2] ?? "4474", OUT = process.argv[3] ?? "qa-sweep-roles-out";
const BASE = `http://localhost:${PORT}`;
mkdirSync(join(OUT, "shots"), { recursive: true });

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form JSON read by a qa script
type J = any;
const api = async (method: string, path: string, body?: unknown, h: Record<string, string> = {}) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", "x-actor": "user-A", ...h }, body: body === undefined ? undefined : JSON.stringify(body) });
  let j: J = null; try { j = await r.json(); } catch { /* none */ } return { status: r.status, body: j };
};
const signIn = async (firmKey: string, actorId: string) => String((await api("POST", "/api/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token ?? "");

type Row = { state: string; scene: string; asked: string; landed: string; h1: string; words: string; buttons: string[]; apis: string[]; errors: string[]; shot: string };
const rows: Row[] = [];

async function main() {
  const story = (await api("GET", "/api/demo/status")).body?.story;
  const family = String(story?.cases?.family ?? "");
  const owner = await signIn("sample-firm", "user-R");
  const H = { authorization: `Bearer ${owner}` };
  const prospects = (await api("GET", "/api/front-office/prospects", undefined, H)).body as { id: string; name: string; stage: { key: string } }[];
  const pid = (n: string) => prospects.find((p) => p.name === n)?.id ?? "none";
  const retainerOf = async (p: string) => ((await api("GET", `/api/front-office/prospects/${p}/retainers`, undefined, H)).body?.[0]?.id ?? "none") as string;
  const leads = (await api("GET", "/api/front-office/leads", undefined, H)).body as { id: string }[];
  const graceRet = await retainerOf(pid("Grace Mensah"));
  const mails = (await api("GET", "/api/demo/platform-inbox?address=grace.mensah%40example.com")).body?.messages ?? [];
  const sign = (mails.flatMap((m: J) => String(m.body).match(/\/sign\/[^\s)>"]+/g) ?? [])[0] ?? "/sign/none") as string;
  const SCREENS: [string, string][] = [
    ["1 front door", "/"], ["1 pricing", "/pricing"], ["2 sign-up", "/sign-up"], ["2 home", "/home"],
    ["2.2 booking page", "/book/sample-firm"], ["2.2 my calendar", "/account/calendar"], ["2.3 connections", "/platform/connections"],
    ["3 pipeline", "/front-office/pipeline"], ["3 prospect", `/front-office/prospects/${pid("Daniel Haddad")}`],
    ["3.1 lead", `/front-office/leads/${leads?.[0]?.id ?? "none"}`],
    ["4 retainer", `/front-office/retainers/${graceRet}`], ["5 signing link", sign], ["5 signed prospect", `/front-office/prospects/${pid("Tomas Novak")}`],
    ["6 case", `/cases/${family}`], ["7 questionnaire", `/cases/${family}/questionnaire`], ["7 client link (no token)", "/link"],
    ["8 forms", `/cases/${family}#forms`], ["10 review", `/cases/${family}#review`], ["11 trust (public)", "/trust"], ["11 my trust", "/platform/trust"],
  ];
  const ONLY = (process.env.ONLY ?? "").split(",").filter(Boolean);
  if (ONLY.length) SCREENS.splice(0, SCREENS.length, ...SCREENS.filter(([s]) => ONLY.includes(s)));
  writeFileSync(join(OUT, "ids.json"), JSON.stringify({ family, prospects: prospects.map((p) => [p.name, p.id, p.stage.key]), graceRet, sign: sign.slice(0, 12) + "…", screens: SCREENS }, null, 1));

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const ctxOf = async (b: Browser) => { const c = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", reducedMotion: "reduce" });
    await c.addInitScript(() => localStorage.setItem("xr-demo-recording", "on")); await c.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort()); return c; };
  const staffSession = (p: Page, token: string, expiresAt: number) => p.evaluate(([t, e]) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: e })), [token, expiresAt] as const);
  const actor = (p: Page, id: string) => p.evaluate((a) => localStorage.setItem("xr-actor", a), id);

  const walk = async (state: string, p: Page, before?: (p: Page) => Promise<void>) => {
    for (const [scene, path] of SCREENS) {
      const apis: string[] = [], errors: string[] = [];
      const onResp = (r: Response) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && !/\/api\/(telemetry|demo\/recording)/.test(u.pathname)) apis.push(`${r.status()} ${r.request().method()} ${u.pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/\/sign\/[^/]+/, "/sign/:t")}`); };
      const onErr = (e: Error) => errors.push(String(e).slice(0, 200));
      p.on("response", onResp); p.on("pageerror", onErr);
      if (before) await before(p);
      await p.goto(`${BASE}${path}`).catch((e) => errors.push(`goto: ${String(e).slice(0, 120)}`));
      await p.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
      await p.waitForTimeout(1200);
      const landed = (() => { try { const u = new URL(p.url()); return u.pathname + u.hash; } catch { return p.url(); } })();
      const h1 = (await p.locator("main h1, h1").first().innerText({ timeout: 1500 }).catch(() => "")).trim().slice(0, 120);
      const words = (await p.evaluate(() => (document.querySelector("main") ?? document.body).innerText).catch(() => "")).replace(/\s+/g, " ").trim().slice(0, 420);
      const buttons = (await p.locator("main button:visible, main a[role=button]:visible").allInnerTexts().catch(() => [])).map((s) => s.trim()).filter(Boolean).slice(0, 25);
      const shot = `${state}--${scene}`.replace(/[^a-z0-9.]+/gi, "-").toLowerCase() + ".png";
      await p.screenshot({ path: join(OUT, "shots", shot) }).catch(() => undefined);
      p.off("response", onResp); p.off("pageerror", onErr);
      rows.push({ state, scene, asked: path.replace(/\/sign\/[^/]+/, "/sign/:t").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id"), landed: landed.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/\/sign\/[^/]+/, "/sign/:t"), h1, words, buttons, apis: [...new Set(apis)], errors, shot });
      console.log(`${state} | ${scene} | ${landed.slice(0, 60)} | ${h1.slice(0, 60)} | api ${[...new Set(apis)].filter((a) => !a.startsWith("2")).join(", ")}`);
    }
  };

  // Staff roles, each with its own fresh session (as the film signs in: the staff session and the case side's person)
  const staff: [string, string, string][] = [
    ["owner (user-R, Owner + Case manager)", "sample-firm", "user-R"], ["case-manager (user-T)", "sample-firm", "user-T"],
    ["case-officer (user-O)", "sample-firm", "user-O"], ["admin-billing (user-F)", "sample-firm", "user-F"],
    ["other-firm-owner (user-S, Sample solo firm)", "sample-solo", "user-S"],
  ];
  for (const [state, firm, id] of staff) {
    const c = await ctxOf(browser), p = await c.newPage(); const t = await signIn(firm, id);
    await p.goto(`${BASE}/pricing`); await staffSession(p, t, Date.now() + 3_600_000); await actor(p, id);
    await walk(state, p); await c.close();
  }

  // Picker people: chosen on /sign-in (the stand-in's "Who are you today?"), no staff session made by hand
  for (const [state, name] of [["picker-config-author (user-A)", "Configuration author"], ["picker-client-a (user-P)", "Client A"], ["picker-case-officer (user-O)", "Case officer"]] as const) {
    const c = await ctxOf(browser), p = await c.newPage();
    await p.goto(`${BASE}/sign-in`); await p.waitForLoadState("networkidle").catch(() => undefined);
    const pick = p.getByRole("button", { name: new RegExp(name) }).first();
    let how = "picked on /sign-in";
    if (await pick.count()) { await pick.click().catch(() => undefined); await p.waitForTimeout(2000); }
    else { how = "no button on /sign-in; xr-actor set as the picker does"; await actor(p, state.match(/user-[A-Z]/)![0]); }
    writeFileSync(join(OUT, `${state.split(" ")[0]}-pick.txt`), `${how}; after the pick: ${p.url()}\n`);
    await walk(state, p); await c.close();
  }

  // Signed out: a fresh browser
  { const c = await ctxOf(browser), p = await c.newPage(); await walk("signed-out", p); await c.close(); }

  // After Sign out: the Owner signs in, opens Home, clicks Sign out in the header, then opens each screen
  const revoked = await signIn("sample-firm", "user-R");
  { const c = await ctxOf(browser), p = await c.newPage();
    await p.goto(`${BASE}/pricing`); await staffSession(p, revoked, Date.now() + 3_600_000); await actor(p, "user-R");
    await p.goto(`${BASE}/home`); await p.waitForLoadState("networkidle").catch(() => undefined);
    const so = p.getByRole("button", { name: "Sign out" }).first(); const had = await so.count();
    if (had) { await so.click(); await p.waitForTimeout(2500); }
    writeFileSync(join(OUT, "after-sign-out.txt"), `Sign out button on /home: ${had ? "yes, clicked" : "NOT FOUND"}; then at ${p.url()}\n` +
      `xr-staff-session after: ${await p.evaluate(() => sessionStorage.getItem("xr-staff-session"))}\nxr-actor after: ${await p.evaluate(() => localStorage.getItem("xr-actor"))}\n`);
    await p.screenshot({ path: join(OUT, "shots", "after-sign-out--landing.png") });
    await walk("after-sign-out", p); await c.close(); }

  // Expired (browser clock): a real token, its expiresAt in the past; the case side's person still in the browser
  { const c = await ctxOf(browser), p = await c.newPage(); const t = await signIn("sample-firm", "user-R");
    await p.goto(`${BASE}/pricing`); await staffSession(p, t, Date.now() - 60_000); await actor(p, "user-R");
    await walk("expired-clock", p); await c.close(); }

  // Expired (server): a token the server has ended (its own sign-out, by the API), still in date in the browser. Run
  // before any later sign-in of the same person, or the server says "signed in elsewhere" instead (one session at a time).
  { const c = await ctxOf(browser), p = await c.newPage(); const t = await signIn("sample-firm", "user-T");
    await api("POST", "/api/platform/session/sign-out", undefined, { authorization: `Bearer ${t}` });
    await p.goto(`${BASE}/pricing`); await staffSession(p, t, Date.now() + 3_600_000); await actor(p, "user-T");
    await walk("expired-server (session ended, Case manager)", p); await c.close(); }

  // A client on their own link (scene 7's way: the officer sends the link, the client signs in with the emailed code)
  { const c = await ctxOf(browser), p = await c.newPage(); const o = await signIn("sample-firm", "user-O");
    await p.goto(`${BASE}/pricing`); await staffSession(p, o, Date.now() + 3_600_000); await actor(p, "user-O");
    const address = `qa.sweep.roles.${Date.now()}@example.com`;
    const inbox = async (a: string) => ((await api("GET", `/api/demo/inbox?address=${encodeURIComponent(a)}`)).body?.messages ?? []) as J[];
    let note: string;
    try { note = (await askedOnce(p, { base: BASE, family, hold: (ms = 300) => p.waitForTimeout(Math.min(ms, 300)), inbox, address })).join("; "); } catch (e) { note = `FAILED: ${String(e).slice(0, 200)}`; }
    await p.screenshot({ path: join(OUT, "shots", "client-link--signed-in.png") });
    const linkUrl = p.url();
    // the client's own browser: drop the officer's session; keep the client's link session (portal/link storage)
    const st = await p.evaluate(() => ({ s: Object.keys(sessionStorage), l: Object.keys(localStorage) }));
    await p.evaluate(() => { sessionStorage.removeItem("xr-staff-session"); localStorage.removeItem("xr-actor"); });
    writeFileSync(join(OUT, "client-link.txt"), `${note}\nlink page: ${linkUrl.replace(/#.*/, "#t=…")}\nstorage keys before dropping the officer's: ${JSON.stringify(st)}\n`);
    await walk("client (own link, signed in with code)", p); await c.close(); }

  await browser.close();
  writeFileSync(join(OUT, "rows.json"), JSON.stringify(rows, null, 1));
}
main().then(() => process.exit(0), (e) => { console.error(e); writeFileSync(join(OUT, "rows.json"), JSON.stringify(rows, null, 1)); process.exit(1); });
