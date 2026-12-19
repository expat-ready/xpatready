// QA-1078 (staging walk runs 48864694868, 48855456941: step 6 waited 30 s at /account; desk reads on #6520): the session
// was never lost. A full page load builds the workspace tabs (web/src/components/workspace.tsx load()) from the "local"
// list, before the refresh brings the session back; that list was saved by the same page as the person's own, so it holds
// their tab ids. load() moves the shown tab to the typed address, and when the session came back the person's kept tabs
// joined, the kept copy of that same tab included: two tabs with one id, and the old address (the case list) was drawn
// over the typed one. /cases then a typed /account showed the case list, so Profile's passkey list never showed.
// Now a kept tab whose id the page already shows never joins, and a kept list is read with each id once.
// In a real browser on an isolated copy with the local stand-in: a staff member signs in on the sign-in page (password,
// set-up, code: the remembered session, the HttpOnly refresh cookie), then each a full page load:
//   pass: /cases typed, then /account typed: the address stays /account, the page is Profile with its passkey section,
//         and the saved tab lists hold each id once (fails on main: the case list, one id twice);
//   pass: the other way (/account, then /cases typed) lands on the case list;
//   fail: a tab list saved with one id twice (an older page's) is read with that id once: the typed address shows;
//   pass: a background tab (a lead's, UI-10) moved since the last full load keeps its newer address (the person's copy), each id once;
//   pass: two background tabs that swapped addresses since then each keep their newer one.
// US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_qa1078 4478 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1078_typed_address_tabs_browser.ts 4478 xr_studio_runtime_qa1078
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4478), DBNAME = process.argv[3] ?? "xr_studio_runtime_qa1078";
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;   // its own address for the doors' per-address limit
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);
// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password), as check_pf4bs_signin_page_browser.ts does.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";

/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written here from the RFC. */
function totp(secret: Buffer, at: number): string {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
function unbase32(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
async function apiSignIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
}
/** A new case officer of the Sample firm (an accepted invitation), as check_qa1075_case_session_restore_browser.ts makes one. */
async function newStaff(ownerToken: string, email: string) {
  const call = (method: string, path: string, body?: unknown) => fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${ownerToken}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const inv = await (await call("POST", "/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] })).json() as { id?: string; detail?: string };
  if (!inv.id) throw new Error(`invitation refused: ${inv.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.id}'`);
  const acc = await (await fetch(`${BASE}/api/public/invitations/${known}/accept`, { method: "POST" })).json() as { handOff?: { url: string }; detail?: string };
  if (!acc.handOff) throw new Error(`accept refused: ${acc.detail}`);
}
/** Every saved workspace tab list in this browser tab: [list, ids] (a list's key names its owner by a hash, never shown). */
const lists = (p: Page) => p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:")).map((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { id: string }[] } | null)?.tabs ?? []).map((t) => t.id)));
const onceEach = (ls: string[][]) => ls.every((ids) => new Set(ids).size === ids.length);
/** A full page load of `path`, settled: where it is, its heading and whether Profile's passkey section shows. */
async function typed(p: Page, path: string) {
  await p.goto(`${BASE}${path}`);
  await p.locator("[data-restoring]").waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
  await p.waitForTimeout(1_000);
  return { at: new URL(p.url()).pathname, h1: (await p.locator("main h1").first().innerText({ timeout: 5_000 }).catch(() => "")).trim(),
    passkeys: await p.locator("[data-passkeys]").first().isVisible().catch(() => false), lists: await lists(p) };
}

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
try {
  const who = `qa1078-${Date.now().toString(36)}@example.com`;
  await newStaff(await apiSignIn(R), who);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(who); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  await p.locator("[data-code-field]").fill(totp(key, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
  const signedIn = await p.locator("[data-account]", { hasText: who }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const cookies = await ctx.cookies();
  ok("QA-1078 set-up: signed in on the sign-in page with the remembered session (the HttpOnly refresh cookie)", signedIn && cookies.some((c) => c.name === "xr_staff_refresh" && c.httpOnly), { signedIn });

  // ---------------------------------------------------------------- pass: /cases, then a typed /account (the walk's steps 5 and 6)
  const list = await typed(p, "/cases");
  ok("QA-1078 set-up: /cases typed shows the case list", list.at === "/cases" && list.h1 === "Cases", list);
  const back = await typed(p, "/account");
  ok("QA-1078 pass (/cases, then /account typed): the address stays /account and the page is Profile with its passkey section (fails on main: the case list)",
    back.at === "/account" && back.h1 === "Profile" && back.passkeys, { at: back.at, h1: back.h1, passkeys: back.passkeys });
  ok("QA-1078 pass: every saved tab list holds each tab id once (fails on main: the shown tab's id twice)", onceEach(back.lists), back.lists);
  const again = await typed(p, "/account");
  ok("QA-1078 pass (a reload of it): still Profile with its passkey section", again.at === "/account" && again.h1 === "Profile" && again.passkeys && onceEach(again.lists), { at: again.at, h1: again.h1, lists: again.lists });

  // ---------------------------------------------------------------- pass: the other way round
  const cases = await typed(p, "/cases");
  ok("QA-1078 pass (/account, then /cases typed): the case list", cases.at === "/cases" && cases.h1 === "Cases" && onceEach(cases.lists), { at: cases.at, h1: cases.h1, lists: cases.lists });

  // ---------------------------------------------------------------- fail: a list saved with one id twice is read once
  await p.evaluate(() => { for (const k of Object.keys(sessionStorage)) if (k.startsWith("xr.workspace.v1:")) { const s = JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs: { id: string; path: string; title: string }[]; active: string } | null; if (s?.tabs.length) sessionStorage.setItem(k, JSON.stringify({ ...s, tabs: [...s.tabs, { ...s.tabs[0], path: "/cases", title: "Cases" }] })); } });
  const twice = await typed(p, "/account");
  ok("QA-1078 fail-guard (a saved list with one id twice): read with that id once, the typed /account shows Profile",
    twice.at === "/account" && twice.h1 === "Profile" && twice.passkeys && onceEach(twice.lists), { at: twice.at, h1: twice.h1, lists: twice.lists });
  // ---------------------------------------------------------------- pass (review r1): a background tab moved since the last load keeps its new address
  //   UI-10 (P-1063): only records are tabs, so the background tabs are leads (before UI-10 they were /account/licence and /home).
  //   The "local" list is the last full load's copy (tab B at lead one); the person's own list has B moved since
  //   (to lead two). A typed /account: the shown tab takes the address, B comes back at lead two, each id once (with only the
  //   shown tab's rule, B's newer copy was turned away and it came back at its old address).
  await p.evaluate(() => {
    const mine = Object.keys(sessionStorage).find((k) => k.startsWith("xr.workspace.v1:") && k !== "xr.workspace.v1:local");
    if (!mine) return;
    sessionStorage.setItem("xr.workspace.v1:local", JSON.stringify({ tabs: [{ id: "qa1078a", path: "/account", title: "Profile" }, { id: "qa1078b", path: "/front-office/leads/qa1078-one", title: "Lead · One" }], active: "qa1078a" }));
    sessionStorage.setItem(mine, JSON.stringify({ tabs: [{ id: "qa1078a", path: "/account", title: "Profile" }, { id: "qa1078b", path: "/front-office/leads/qa1078-two", title: "Lead · Two" }], active: "qa1078a" }));
  });
  const moved = await typed(p, "/account");
  const bAt = await p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:") && k !== "xr.workspace.v1:local").map((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { id: string; path: string }[] } | null)?.tabs ?? []).filter((t) => t.id === "qa1078b").map((t) => t.path)).flat());
  ok("QA-1078 pass (a background tab moved since the last load): the typed /account shows Profile, the moved tab keeps its new address (lead two), each id once",
    moved.at === "/account" && moved.h1 === "Profile" && moved.passkeys && onceEach(moved.lists) && bAt.length === 1 && bAt[0] === "/front-office/leads/qa1078-two", { at: moved.at, h1: moved.h1, lists: moved.lists, bAt });
  // ---------------------------------------------------------------- pass (Copilot on #6520): two background tabs that swapped addresses since the last load
  //   The last full load's copy has B at lead two and C at lead one; the person's own list has them swapped. Each
  //   takes its newer address (judged against the other's old address, each came back where it was).
  await p.evaluate(() => {
    const mine = Object.keys(sessionStorage).find((k) => k.startsWith("xr.workspace.v1:") && k !== "xr.workspace.v1:local");
    if (!mine) return;
    sessionStorage.setItem("xr.workspace.v1:local", JSON.stringify({ tabs: [{ id: "qa1078a", path: "/account", title: "Profile" }, { id: "qa1078b", path: "/front-office/leads/qa1078-two", title: "Lead · Two" }, { id: "qa1078c", path: "/front-office/leads/qa1078-one", title: "Lead · One" }], active: "qa1078a" }));
    sessionStorage.setItem(mine, JSON.stringify({ tabs: [{ id: "qa1078a", path: "/account", title: "Profile" }, { id: "qa1078b", path: "/front-office/leads/qa1078-one", title: "Lead · One" }, { id: "qa1078c", path: "/front-office/leads/qa1078-two", title: "Lead · Two" }], active: "qa1078a" }));
  });
  const swapped = await typed(p, "/account");
  const at = await p.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:") && k !== "xr.workspace.v1:local").flatMap((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { id: string; path: string }[] } | null)?.tabs ?? []).map((t) => [t.id, t.path]))));
  ok("QA-1078 pass (two background tabs swapped addresses since the last load): each keeps its newer address, each id and each address once, the typed /account shows Profile",
    swapped.at === "/account" && swapped.h1 === "Profile" && onceEach(swapped.lists) && at.qa1078b === "/front-office/leads/qa1078-one" && at.qa1078c === "/front-office/leads/qa1078-two", { at: swapped.at, h1: swapped.h1, lists: swapped.lists, paths: at });
  ok("QA-1078: no page error in any of these loads", errors.length === 0, errors.slice(0, 3));
  await ctx.close();
} finally {
  sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
