// STAGING-NO-PICKER (QA-1395, Gap · Major, film path; P-1045 "No role picker", PF-123): off a local copy /sign-in is the
// firm's own sign-in, never the simulated person picker ("Who are you today?"). One isolated copy (PLATFORM_IDENTITY=local,
// so the card's email-and-password door works); "run as staging" is the browser seeing GET /api/demo/status answer 404,
// the switch #7491's gate uses (check_stray_signin_gate_browser.ts):
//   S1  staging, signed out, at 1440 and 390 px: /sign-in, /sign-in/, /Sign-in and /sign-in?as=user-O (the picker's own
//       address, and with a person named) each show the firm's sign-in card (Email, Password) at that address; no picker
//       text ("Who are you today", "Simulated people", "Pick a role", "More people"), no person card or "Sign in as"
//       control, no header person picker, no "Local stand-in", nothing stored as xr-actor.
//   S2  staging, signed in on that /sign-in card (the Owner: password, authenticator set-up): sent on to /home in the
//       firm's frame (their name), with no picker; /sign-in typed again goes to /home too.
//   S3  the qa check from #7620 (tests/qa/check_qa1395_staging_no_role_picker.cjs, unchanged) run against this copy
//       through a small proxy that answers /api/demo/status 404, as staging's server does: exit 0.
//   L1  the Local copy is unchanged, at 1440 and 390 px: /sign-in is "Who are you today?" with the four person cards and
//       "More people"; choosing the Configuration author still starts the walk (/start).
// US$0, no model call, never :4400. Starts and stops its own copy:
//   tsx --tsconfig api/tsconfig.json tests/check_staging_no_picker_browser.ts [name=nopicker] [port=4587]   (from studio/)
import { execFileSync, spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { createServer, request as httpRequest, type Server } from "node:http";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "nopicker", PORT = Number(process.argv[3] ?? 4587), PROXY = PORT + 1;
if (PORT === 4400 || PROXY === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "STAGING-NO-PICKER", "screenshots"); mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const iso = (action: string, args: string[] = []) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...args], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 600_000 });
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
function readTail() { try { return readFileSync(join(STUDIO, "var", `isolated-${NAME}`, "api.log"), "utf8").slice(-600); } catch { return ""; } }

// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password), as check_stray_signin_gate_browser.ts.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
function totp(secret: Buffer, at: number): string {   // RFC 6238 (SHA-1, 30-second steps, 6 digits)
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
function unbase32(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}

const PICKER_WORDS = /Who are you today|Simulated people|Pick a role|More people|Sign in as /i;
const words = (p: Page) => p.locator("body").innerText().catch(() => "");
const textOf = async (p: Page, sel: string) => ((await p.locator(sel).count()) ? (await p.locator(sel).first().innerText().catch(() => "")).trim() : "");
async function look(p: Page, address: string) {
  await p.goto(`${BASE}${address}`);
  // A wait fails loudly: `drawn` is false when nothing drew in time, and every caller asserts it.
  const drawn = await p.locator("[data-sign-in-card], [data-sign-in], [data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await p.waitForTimeout(400);
  const text = (await words(p)).replace(/\s+/g, " ");
  const fields = await p.locator("input:visible").evaluateAll((es) => es.map((e) => ((e as HTMLInputElement).labels?.[0]?.innerText || (e as HTMLInputElement).type || "").trim()));
  return {
    address, drawn, path: new URL(p.url()).pathname, card: await p.locator("[data-sign-in-card]").count(), h1: await textOf(p, "h1"),
    email: fields.some((f) => /email/i.test(f)), password: fields.some((f) => /password/i.test(f)),
    pickerWords: (text.match(PICKER_WORDS) ?? [""])[0], pickerPage: await p.locator("[data-sign-in]").count(), personCards: await p.locator("[data-sign-in-as]").count(), visibleCards: await p.locator("[data-sign-in-as]:visible").count(),
    headerPicker: await p.locator("[data-person-picker]").count(), standIn: await p.locator("[data-stand-in-sign-in]").count(),
    stored: await p.evaluate(() => localStorage.getItem("xr-actor")), staffName: await textOf(p, "[data-staff-name]"),
  };
}

/** S3: staging's signal for a page served from this copy: /api/demo/status answers 404, everything else passes through. */
function stagingProxy(): Promise<Server> {
  const s = createServer((req, res) => {
    if (/^\/api\/demo\/status(\?|$)/i.test(req.url ?? "")) { res.writeHead(404); res.end(); return; }
    const up = httpRequest({ host: "127.0.0.1", port: PORT, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${PORT}` } }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res); });
    up.on("error", () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(up);
  });
  return new Promise((resolve) => s.listen(PROXY, "127.0.0.1", () => resolve(s)));
}

let browser: Browser | null = null, proxy: Server | null = null;
try {
  iso("start", ["--ttl", "30", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  ok("setup: the copy answers /api/health/ready", await ready(), readTail());
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const fresh = (width: number) => browser!.newContext({ viewport: { width, height: 900 }, locale: "en-CA", deviceScaleFactor: 1 });
  const staging = async (width: number) => { const c = await fresh(width); await c.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" })); return c; };
  const signIn = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) }).then((r) => r.json() as Promise<{ token?: string }>, () => ({} as { token?: string }));
  const me = signIn.token ? await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${signIn.token}` } }).then((r) => r.json() as Promise<{ email?: string; roles?: string[] }>) : {};
  const OWNER = me.email ?? "";
  ok("setup: the Sample firm's Owner's email read back (for S2)", !!OWNER && (me.roles ?? []).includes("OWNER"), me);

  // S1: staging, signed out, both widths.
  for (const width of [1440, 390]) {
    const ctx = await staging(width), p = await ctx.newPage();
    for (const a of ["/sign-in", "/sign-in/", "/Sign-in", "/sign-in?as=user-O"]) {
      const r = await look(p, a);
      ok(`S1 (staging, signed out, ${width} px) ${a}: the firm's sign-in card (Email, Password) at that address; no picker text or control, nothing stored`,
        r.drawn && r.card === 1 && /Sign in to your firm/.test(r.h1) && r.email && r.password && r.path === a.split("?")[0] && r.pickerWords === "" && r.pickerPage === 0 && r.personCards === 0 && r.headerPicker === 0 && r.standIn === 0 && r.stored === null, r);
      if (a === "/sign-in") await p.screenshot({ path: join(SHOTS, `s1-staging-sign-in-${width}.png`), fullPage: true });
    }
    await ctx.close();
  }

  // S2: staging, signed in on the /sign-in card: on to /home; /sign-in again goes to /home.
  {
    const ctx: BrowserContext = await staging(1440), p = await ctx.newPage();
    await look(p, "/sign-in");
    await p.getByLabel("Email", { exact: true }).fill(OWNER); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
    await p.getByRole("button", { name: "Next", exact: true }).click();
    const setUp = await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (setUp) {
      const secret = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
      await p.locator("[data-code-field]").fill(totp(secret, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
    }
    ok("S2 setup: the card's password door asks the Owner to set up an authenticator (a fresh copy)", setUp);
    await p.waitForURL((u) => u.pathname === "/home", { timeout: 30_000 }).catch(() => undefined);
    const drawn = await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
    const text = (await words(p)).replace(/\s+/g, " ");
    const r = { drawn, path: new URL(p.url()).pathname, name: await textOf(p, "[data-staff-name]"), card: await p.locator("[data-sign-in-card]").count(), picker: (text.match(PICKER_WORDS) ?? [""])[0], stored: await p.evaluate(() => localStorage.getItem("xr-actor")) };
    ok("S2 (staging) signed in on the /sign-in card: on to /home in the firm's frame (their name), no card, no picker", r.drawn && r.path === "/home" && !!r.name && r.card === 0 && r.picker === "" && r.stored === null, r);
    await p.screenshot({ path: join(SHOTS, "s2-staging-signed-in-home-1440.png"), fullPage: true });
    const again = await look(p, "/sign-in");
    await p.waitForURL((u) => u.pathname === "/home", { timeout: 15_000 }).catch(() => undefined);
    ok("S2 (staging) signed in, /sign-in typed again: /home, no picker", new URL(p.url()).pathname === "/home" && again.pickerPage === 0 && again.personCards === 0, { ...again, now: p.url() });
    await ctx.close();
  }

  // S3: qa's own check (#7620), unchanged, against this copy as staging answers.
  {
    proxy = await stagingProxy();
    // Run alongside, never spawnSync: the proxy answers from this same process.
    const qa = await new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
      const c = spawn(process.execPath, [join(STUDIO, "tests", "qa", "check_qa1395_staging_no_role_picker.cjs"), `http://127.0.0.1:${PROXY}`], { cwd: STUDIO,
        // The check launches Playwright's own Chromium unless PW_CHROMIUM names one: the image's Chrome where there is one (launch-options.cjs).
        env: { ...process.env, ...(!process.env.PW_CHROMIUM && existsSync("/opt/google/chrome/chrome") ? { PW_CHROMIUM: "/opt/google/chrome/chrome" } : {}) } });
      let stdout = "", stderr = "";
      c.stdout.on("data", (d) => { stdout += d; }); c.stderr.on("data", (d) => { stderr += d; });
      const t = setTimeout(() => c.kill("SIGKILL"), 300_000);
      c.on("close", (status) => { clearTimeout(t); resolve({ status, stdout, stderr }); });
    });
    const out = `${qa.stdout}${qa.stderr}`.trim();
    console.log(out.split("\n").map((l) => `    qa> ${l}`).join("\n"));
    ok("S3 qa's check_qa1395_staging_no_role_picker.cjs (from #7620), run as staging: exit 0, R1 to R3 at 1440 and 390 px", qa.status === 0 && /6 passed, 0 failed/.test(out), { status: qa.status, tail: out.slice(-400) });
  }

  // L1: the Local copy is unchanged.
  for (const width of [1440, 390]) {
    const ctx = await fresh(width), p = await ctx.newPage();
    const r = await look(p, "/sign-in");
    ok(`L1 (local, ${width} px) /sign-in: "Who are you today?" with the four person cards and "More people", no firm sign-in card`,
      r.drawn && r.h1 === "Who are you today?" && r.pickerPage === 1 && r.visibleCards === 4 && /More people/.test(await words(p)) && r.card === 0, r);
    if (width === 1440) {
      await p.screenshot({ path: join(SHOTS, "l1-local-sign-in-1440.png"), fullPage: true });
      await p.locator('[data-sign-in-as="user-A"]').click().catch(() => undefined);
      await p.waitForURL((u) => u.pathname !== "/sign-in", { timeout: 15_000 }).catch(() => undefined);
      ok("L1 (local) choosing the Configuration author still starts the walk (/start or the programs) as that person", /^\/(start|programs|content)/.test(new URL(p.url()).pathname) && (await p.evaluate(() => localStorage.getItem("xr-actor"))) !== null, { url: p.url() });
    }
    await ctx.close();
  }
} catch (e) {
  fail++; console.log(`FAIL  STAGING-NO-PICKER: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1200)}`);
} finally {
  try { await browser?.close(); } catch { /* closed */ }
  try { proxy?.close(); } catch { /* closed */ }
  try { iso("stop"); } catch { /* the copy stops itself by its ttl */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
