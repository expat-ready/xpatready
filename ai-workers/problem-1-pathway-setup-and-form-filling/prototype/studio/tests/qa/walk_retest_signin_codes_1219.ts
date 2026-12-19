// qa QA-RETEST-FIXED (19 Dec): QA-840 and QA-832 walked on the staff sign-in card in a browser, as a person types, at 1440
// and 390 px. QA-840: the authenticator code typed as the app shows it ("123 456") or with a trailing space signs in.
// QA-832: the fifth wrong code says "Too many wrong codes. Start again.", not the timeout's words. A fresh invitee per
// width (the local stand-in, PLATFORM_IDENTITY=local). Seats lent to the Sample firm's plan are given back. US$0.
//   zsh tools/isolated.sh qa_rts 4474 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh tools/isolated.sh qa_rts 4474 stop' EXIT \
//     && npx tsx tests/qa/walk_retest_signin_codes_1219.ts 4474 xr_studio_qa_rts [shots dir]     (from studio/)
import "reflect-metadata";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4474), DBNAME = process.argv[3] ?? "xr_studio_qa_rts", SHOTS = process.argv[4] ?? "";
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const PASSWORD = "Sample-pass-01";   // the local stand-in's Sample password (api/src/platform/identity/session/sign-in.ts)
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);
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
const step = () => Math.floor(Date.now() / 30_000);
async function apiSignIn(email: string): Promise<string> {
  const b = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  return b.token;
}
async function newStaff(owner: string, email: string) {
  const inv = await (await fetch(`${BASE}/api/platform/staff/invitations`, { method: "POST", headers: { authorization: `Bearer ${owner}`, "content-type": "application/json" }, body: JSON.stringify({ email, roles: ["CASE_OFFICER"] }) })).json() as { id?: string; detail?: string };
  if (!inv.id) throw new Error(`invitation refused: ${inv.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.id}'`);
  const acc = await (await fetch(`${BASE}/api/public/invitations/${known}/accept`, { method: "POST" })).json() as { handOff?: unknown; detail?: string };
  if (!acc.handOff) throw new Error(`accept refused: ${acc.detail}`);
}
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const shot = async (p: Page, name: string) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }); } };
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
const signedInAs = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
async function page(width: number) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, extraHTTPHeaders: { "x-forwarded-for": `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}` } });
  return ctx.newPage();
}
async function toPassword(p: Page, email: string) {
  await p.goto(`${BASE}/account`); await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
}

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 10} where id = '${plan[0]}'`);
try {
  const owner = await apiSignIn(R);
  for (const w of [1440, 390]) {
    const who = `qa-rtf-${run}-${w}@example.com`;
    await newStaff(owner, who);
    // QA-840: set-up, then the right code typed as the app shows it, "123 456".
    const p = await page(w); await toPassword(p, who);
    await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
    const secret = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
    const c1 = step(), code = totp(secret, c1);
    await p.locator("[data-code-field]").fill(`${code.slice(0, 3)} ${code.slice(3)}`); await p.getByRole("button", { name: "Finish set-up" }).click();
    const in1 = await signedInAs(p, who);
    ok(`QA-840 pass: the right code typed "123 456" finishes set-up and signs in @${w}`, in1, in1 ? undefined : await errorText(p));
    await shot(p, `qa840-spaced-code-${w}`); await p.context().close();
    // QA-840: the next sign-in, the right code with a trailing space.
    const q = await page(w); await toPassword(q, who); await q.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    await q.locator("[data-code-field]").fill(`${totp(secret, Math.max(step(), c1) + 1)} `); await q.getByRole("button", { name: "Verify" }).click();
    const in2 = await signedInAs(q, who);
    ok(`QA-840 pass: the right code with a trailing space signs in @${w}`, in2, in2 ? undefined : await errorText(q));
    await q.context().close();
    // QA-832: five wrong codes on one attempt.
    const r = await page(w); await toPassword(r, who); await r.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    const good = new Set([-1, 0, 1, 2].map((d) => totp(secret, step() + d)));
    let bad = 100000; const said: string[] = [];
    for (let i = 0; i < 5; i++) {
      while (good.has(String(bad))) bad++;
      if (!(await r.locator("[data-code-field]").count())) break;
      await r.locator("[data-code-field]").fill(String(bad++)); await r.getByRole("button", { name: "Verify" }).click();
      await r.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 }); await r.waitForTimeout(400);
      said.push(await errorText(r));
    }
    await shot(r, `qa832-fifth-wrong-code-${w}`);
    ok(`QA-832 fail: the fifth wrong code says "Too many wrong codes. Start again." @${w}`, said[4] === "Too many wrong codes. Start again.", said.join(" | "));
    ok(`QA-832: never the timeout's words on the way @${w}`, !said.some((s) => /took too long/.test(s)), said.join(" | "));
    await r.context().close();
  }
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close();
}
process.exitCode = summary() ? 1 : 0;
