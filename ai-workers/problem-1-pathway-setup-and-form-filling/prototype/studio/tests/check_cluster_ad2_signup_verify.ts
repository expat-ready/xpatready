// CL-AD2 (bug cluster AD2, item R1.80; brief night/briefs/2026-12-18-5.md; P-1114, P-1102): the sign-up "Confirm your
// email" page on an isolated copy, over the real doors (local identity stand-in, the demo platform inbox; no real email).
//   QA-1428 "Not received? Send a new code": the wait in words; one code a minute per sign-up and 3 emails an hour per
//           address; the door takes the link's token only (never an email), so its answer cannot say whether an address
//           has an account; only the newest code works (the old link and the old code are refused).
//   QA-1429 (firm key only): a Copy button beside the firm key on "Email confirmed".
// Browser at 1440 and 390 px, keyboard at 390, axe-core (WCAG A/AA: 0 violations) on every state.
//   zsh studio/tools/isolated.sh screens_ad2 4596 start PLATFORM_IDENTITY=local && tsx studio/tests/check_cluster_ad2_signup_verify.ts 4596 xr_studio_screens_ad2
import "reflect-metadata";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4596), DBNAME = process.argv[3] ?? "xr_studio_screens_ad2";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CL-AD2", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PASS_WORDS = "Correct-horse-ad2-9!";   // Sample sign-up password
const VERIFY = "Your ExpatReady verification code", NEW_CODE = "Your new ExpatReady verification code";
const RESENT = "We have sent a new code. It can take a few minutes to arrive: check your spam folder too. Only the newest code works.";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Ans = { status: number; body: Record<string, unknown> & { detail?: string; code?: string; token?: string; message?: string; waitSeconds?: number } };
async function post(path: string, body: unknown): Promise<Ans> {
  const r = await fetch(`${BASE}/api/public/${path}`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const t = await r.text(); return { status: r.status, body: t ? JSON.parse(t) : {} };
}
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json()) as { messages?: { subject: string; body: string }[] }).messages ?? [];
async function mailOf(address: string, subject: string, count = 1) {
  for (let i = 0; i < 100; i++) { const m = (await inbox(address)).filter((x) => x.subject === subject); if (m.length >= count) return m; await wait(200); }
  throw new Error(`STOP  no "${subject}" (${count}) in the inbox of ${address}`);
}
const linkOf = (body: string) => { const m = body.match(/\/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/); if (!m) throw new Error("STOP  no verification link in the email"); return { path: m[0], token: m[1], code: m[2] }; };
/** A sign-up through the real door (the form's stamp, the current terms, the minimum fill time). */
async function signUp(email: string) {
  const plans = await (await fetch(`${BASE}/api/public/plans`)).json() as { formStamp: string; terms: { id: string }[] };
  await wait(3200);
  const r = await post("signup", { email, password: PASS_WORDS, firmName: `Sample AD2 Firm ${run}`, countryCode: "CA", planCode: "team", period: "MONTHLY", acceptedTerms: plans.terms.map((t) => t.id), formStamp: plans.formStamp });
  if (r.status !== 202) throw new Error(`STOP  sign-up answered ${r.status} ${JSON.stringify(r.body)}`);
}
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const errors: string[] = [];
async function newPage(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  ok(`CL-AD2 axe: ${name}: 0 WCAG A/AA violations`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const noSideways = async (name: string, p: Page) => ok(`CL-AD2 ${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const resendButton = (p: Page) => p.getByRole("button", { name: "Not received? Send a new code" });

try {
  // ---------------------------------------------------------------- set-up: four sign-ups, one minute's wait shared
  const apiEmail = `owner.ad2api.${run}@example.com`, capEmail = `owner.ad2cap.${run}@example.com`, wideEmail = `owner.ad2wide.${run}@example.com`, phoneEmail = `owner.ad2phone.${run}@example.com`;
  const raceEmail = `owner.ad2race.${run}@example.com`, countEmail = `owner.ad2count.${run}@example.com`;
  await signUp(apiEmail); await signUp(wideEmail); await signUp(phoneEmail); await signUp(raceEmail); await signUp(countEmail);
  for (let i = 0; i < 3; i++) await signUp(capEmail);   // 3 emails to this address this hour (the door's cap, shared with sign-up)
  const first = linkOf((await mailOf(apiEmail, VERIFY))[0].body), wide = linkOf((await mailOf(wideEmail, VERIFY))[0].body), phone = linkOf((await mailOf(phoneEmail, VERIFY))[0].body);
  // the live sign-up's link (the inbox's order is not relied on: the live row's token hash picks it)
  const capLinks = (await mailOf(capEmail, VERIFY, 3)).map((m) => linkOf(m.body)), hashOf = (t: string) => createHash("sha256").update(t).digest("hex");
  let cap: ReturnType<typeof linkOf> | undefined;
  for (let i = 0; i < 50 && !cap; i++) { const live = sql(`select coalesce(max(token_hash), '') from platform_signup_pending where email = '${capEmail}' and used_at is null`); cap = capLinks.find((l) => hashOf(l.token) === live); if (!cap) await wait(200); }
  if (!cap) throw new Error("STOP  no email carries the live sign-up's link");
  const race = linkOf((await mailOf(raceEmail, VERIFY))[0].body), count = linkOf((await mailOf(countEmail, VERIFY))[0].body);
  const wrongOf = (c: string) => String((Number(c) + 1) % 1_000_000).padStart(6, "0");
  for (let i = 0; i < 3; i++) await post("signup/verify", { token: count.token, code: wrongOf(count.code) });   // 3 of the 5 wrong codes, before the new code
  const started = Date.now();

  // ------------------------------------------------------- QA-1428 API: too soon, a wait in seconds, nothing sent
  const soon = await post("signup/resend", { token: first.token });
  ok("QA-1428 fail (one code a minute): Send a new code within a minute of the last one → 429 RESEND_TOO_SOON, the wait in words and in seconds, no new email", soon.status === 429 && soon.body.code === "RESEND_TOO_SOON" && /Wait a minute/.test(soon.body.detail ?? "") && Number(soon.body.waitSeconds) > 0 && Number(soon.body.waitSeconds) <= 60 && (await inbox(apiEmail)).filter((m) => m.subject === NEW_CODE).length === 0, soon);
  // The door never takes an email: an unknown token, a malformed one and an email in the body are all refused the same as verify's.
  const unknown = await post("signup/resend", { token: "A".repeat(43) }), verifyUnknown = await post("signup/verify", { token: "A".repeat(43), code: "123456" });
  const withEmail = await post("signup/resend", { email: apiEmail });
  ok("QA-1428 fail (no account answer): an unknown token → verify's own 404 and words; a body with an email (no token) → 422, never a 'sent' or an account answer", unknown.status === 404 && unknown.body.detail === verifyUnknown.body.detail && withEmail.status === 422 && !JSON.stringify(withEmail.body).includes(apiEmail) && withEmail.body.status !== "sent", { unknown, withEmail });

  // Browser at 1440, at once: the page offers Send a new code; pressing it too soon shows the server's wait in words.
  const w = await newPage(1440);
  await w.goto(`${BASE}${wide.path}`); await w.locator('[data-signup-verify="form"]').waitFor({ timeout: 20_000 });
  ok("QA-1428 pass (1440): Confirm your email offers \"Not received? Send a new code\" with a line that the email can take a few minutes", (await resendButton(w).count()) === 1 && (await w.locator("[data-signup-resend]").innerText()).includes("can take a few minutes"));
  await axe("Confirm your email (1440)", w); await shot(w, "ad2-verify-1440");
  await resendButton(w).focus(); await w.keyboard.press("Enter"); await w.locator('[data-signup-resend-words="refused"]').waitFor({ timeout: 10_000 });
  const tooSoonWords = await w.locator("[data-signup-resend]").innerText();
  ok("QA-1428 fail (1440): pressed within the minute → \"Wait a minute\", \"You can ask for another code in N seconds\", the button marked unavailable (aria-disabled)", /Wait a minute/.test(tooSoonWords) && /You can ask for another code in \d+ seconds?\./.test(tooSoonWords) && (await resendButton(w).getAttribute("aria-disabled")) === "true" && Number(await resendButton(w).evaluate((e) => getComputedStyle(e).opacity)) < 1, tooSoonWords);   // break round 2 N2: it also looks unavailable
  ok("QA-1428 (review I2, keyboard): after the refusal, focus stays on Send a new code (not the page's body)", await w.evaluate(() => document.activeElement?.hasAttribute("data-signup-resend-button")));
  await axe("Confirm your email, too soon (1440)", w);

  // --------------------------------------------------------------------------------------------------- after a minute
  await wait(Math.max(0, 62_000 - (Date.now() - started)));
  const capped = await post("signup/resend", { token: cap.token });
  ok("QA-1428 fail (3 emails an hour): an address that already had 3 emails this hour → 429 RESEND_HOUR_LIMIT in words, and no fourth email", capped.status === 429 && capped.body.code === "RESEND_HOUR_LIMIT" && /3 emails/.test(capped.body.detail ?? "") && Number(capped.body.waitSeconds) > 3000 && Number(capped.body.waitSeconds) <= 3600 && (await inbox(capEmail)).length === 3, capped);   // break m4: with the wait until the oldest email is an hour old
  const sent = await post("signup/resend", { token: first.token });
  const second = linkOf((await mailOf(apiEmail, NEW_CODE))[0].body);
  ok("QA-1428 pass (API): after a minute → 200, the answer's words, a new token (not the old), the wait (60 s), and no email address in the answer; a new email with a new link",
    sent.status === 200 && sent.body.message === RESENT && typeof sent.body.token === "string" && sent.body.token !== first.token && sent.body.waitSeconds === 60 && !JSON.stringify(sent.body).includes(apiEmail) && second.token === sent.body.token, sent);
  ok("QA-1428 pass (API): one live sign-up for the address, the old one ended as REPLACED", sql(`select count(*) filter (where used_at is null) || ',' || count(*) filter (where outcome = 'REPLACED') from platform_signup_pending where email = '${apiEmail}'`) === "1,1");
  ok("QA-1428 fail (review I3b, no longer life): the new sign-up keeps the old one's end (a new code never extends the 24 hours)", sql(`select count(distinct expires_at) || ',' || count(*) from platform_signup_pending where email = '${apiEmail}'`) === "1,2");
  // Review I1: two presses at once → one new code, and it works
  const [r1, r2] = await Promise.all([post("signup/resend", { token: race.token }), post("signup/resend", { token: race.token })]);
  await mailOf(raceEmail, NEW_CODE); await wait(1500);
  const raceNew = (await inbox(raceEmail)).filter((m) => m.subject === NEW_CODE);
  const won = [r1, r2].find((r) => r.status === 200), lost = [r1, r2].find((r) => r.status !== 200);
  const raceLink = raceNew.length === 1 ? linkOf(raceNew[0].body) : null;
  const raceOk = raceLink && won && lost?.status === 429 && lost.body.code === "RESEND_TOO_SOON" ? await post("signup/verify", { token: raceLink.token, code: raceLink.code }) : null;
  ok("QA-1428 (review I1, two at once): two presses together → one 200 and one 429 \"wait\", exactly one new email, and its link and code confirm", raceOk?.status === 200, { r1: r1.status, r2: r2.status, emails: raceNew.length, confirm: raceOk?.status });
  // Review I3a: the wrong-code count carries over (3 before, 2 after = the 5 that end the sign-up)
  const countSent = await post("signup/resend", { token: count.token }), countNew = linkOf((await mailOf(countEmail, NEW_CODE))[0].body);
  for (let i = 0; i < 2; i++) await post("signup/verify", { token: countNew.token, code: wrongOf(countNew.code) });
  const countRight = await post("signup/verify", { token: countNew.token, code: countNew.code });
  ok("QA-1428 fail (review I3a, wrong codes carry over): 3 wrong codes, a new code, 2 more wrong → the right new code is refused (404), no firm", countSent.status === 200 && countRight.status === 404 && sql(`select count(*) from platform_firm where owner_email = '${countEmail}'`) === "0", { countSent: countSent.status, countRight: countRight.status });
  const oldLink = await post("signup/verify", { token: first.token, code: first.code });
  const oldCode = second.code === first.code ? null : await post("signup/verify", { token: second.token, code: first.code });
  ok("QA-1428 fail (the old code): the old link with its own code → 404 REPLACED \"newest email\" (break m2); the old code on the new link → CODE_WRONG; Send a new code on the old link → 404", oldLink.status === 404 && oldLink.body.code === "REPLACED" && /newest email/.test(oldLink.body.detail ?? "") && (oldCode === null || (oldCode.status === 422 && oldCode.body.code === "CODE_WRONG")) && (await post("signup/resend", { token: first.token })).status === 404, { oldLink, oldCode });
  const confirmed = await post("signup/verify", { token: second.token, code: second.code });
  ok("QA-1428 pass (the new code): the new link and the new code make the firm", confirmed.status === 200 && typeof confirmed.body.firmKey === "string" && sql(`select count(*) from platform_firm where owner_email = '${apiEmail}'`) === "1", confirmed.status);
  const afterMade = await post("signup/verify", { token: first.token, code: first.code });
  ok("QA-1428 fail (break round 2 N1): once the newest code made the firm, the old link no longer says \"newest email\" but gets the one 404 (its page offers a new link and Sign in)", afterMade.status === 404 && afterMade.body.code === "NOT_FOUND", afterMade.body);

  // Browser at 1440: after the minute, Send a new code; the page says which code counts; the newest code confirms.
  await w.waitForFunction(() => !document.querySelector("[data-signup-resend-button]")?.hasAttribute("aria-disabled"), null, { timeout: 15_000 });
  ok("QA-1428 (review N1): once the wait is over, the \"wait a minute\" words are gone and the button is available", (await w.locator('[data-signup-resend-words="refused"]').count()) === 0 && (await w.locator("[data-signup-resend-wait]").count()) === 0);
  // Fresh review I1: Confirm pressed while the new code is being sent waits (no firm on the old code, no late answer over the done view)
  let release: () => void = () => {};
  const heldAnswer = new Promise<void>((r) => { release = r; });
  await w.route("**/api/public/signup/resend", async (route) => { await heldAnswer; await route.continue(); });
  await resendButton(w).click(); await wait(300);
  await w.locator("[data-signup-confirm]").click(); await wait(1500);
  const whileSending = { view: await w.locator("[data-signup-verify]").getAttribute("data-signup-verify"), firms: sql(`select count(*) from platform_firm where owner_email = '${wideEmail}'`) };
  release(); await w.locator('[data-signup-resend-words="sent"]').waitFor({ timeout: 10_000 }); await w.unroute("**/api/public/signup/resend");
  ok("QA-1428 (fresh review I1): Confirm pressed while a new code is being sent does nothing (still the form, no firm); the send then finishes", whileSending.view === "form" && whileSending.firms === "0", whileSending);
  const sentWords = await w.locator("[data-signup-resend]").innerText(), hint = await w.locator("[data-signup-verify-hint]").innerText();
  ok("QA-1428 pass (1440): the page says the code was sent, that only the newest works, the wait in words (1 minute), and empties the filled-in old code", sentWords.includes(RESENT) && /You can ask for another code in (1 minute|\d+ seconds)\./.test(sentWords) && hint.includes("Codes from earlier emails no longer work") && (await w.locator("[data-signup-code]").inputValue()) === "" && await w.evaluate(() => document.activeElement?.hasAttribute("data-signup-code")), { sentWords, hint });
  await axe("Confirm your email, new code sent (1440)", w); await shot(w, "ad2-verify-new-code-1440");
  const wideNew = linkOf((await mailOf(wideEmail, NEW_CODE))[0].body);
  // the old email's link, opened while the newest is live: "newest email"
  const old = await newPage(1440);
  await old.goto(`${BASE}${wide.path}`); await old.locator('[data-signup-verify="form"]').waitFor({ timeout: 20_000 });
  await old.locator("[data-signup-confirm]").click(); await old.locator('[data-signup-verify="closed"]').waitFor({ timeout: 20_000 });
  ok("QA-1428 fail (1440, break m2): the first email's link, opened after a new code → \"We have sent a newer code … newest email\", and no \"Send a new link\" (which would end the live sign-up)", (await old.locator("[data-signup-verify-words]").innerText()).startsWith("We have sent a newer code to this email.") && (await old.getByRole("link", { name: "Send a new link" }).count()) === 0 && (await old.getByRole("link", { name: "Not received the newest email? Sign up again" }).count()) === 1, await old.locator("[data-signup-verify-words]").innerText());
  await old.context().close();
  // the old code typed on the page → the door's words on the field (only the newest works)
  if (wideNew.code !== wide.code) {
    await w.locator("[data-signup-code]").fill(wide.code); await w.locator("[data-signup-confirm]").click();
    await w.getByText("That code is not the one we sent.").first().waitFor({ timeout: 10_000 });
    ok("QA-1428 fail (1440): the old code typed after a new one was sent → \"That code is not the one we sent.\", no firm", sql(`select count(*) from platform_firm where owner_email = '${wideEmail}'`) === "0");
  }
  await w.locator("[data-signup-code]").fill(wideNew.code); await w.locator("[data-signup-confirm]").click();
  await w.locator('[data-signup-verify="done"]').waitFor({ timeout: 20_000 });

  // ------------------------------------------------------------------------------------------- QA-1429 Copy (1440)
  const key = await w.locator("[data-signup-firm-key]").innerText();
  const copy = w.getByRole("button", { name: "Copy firm key" });
  ok("QA-1429 pass (1440): Email confirmed shows the firm key with one Copy button named \"Copy firm key\"", key.length > 0 && (await copy.count()) === 1 && (await copy.innerText()).startsWith("Copy"), key);
  await copy.click(); await w.locator('[data-copy-status="yes"]').waitFor({ timeout: 10_000 });
  // break m6: a second press empties the status line first, so a screen reader hears it again
  await w.evaluate(() => { const el = document.querySelector('[data-copy-button] [role="status"]')!; (window as unknown as { seen: string[] }).seen = []; new MutationObserver(() => (window as unknown as { seen: string[] }).seen.push(el.textContent ?? "")).observe(el, { childList: true, characterData: true, subtree: true }); });
  await copy.click(); await w.waitForFunction(() => { const s = (window as unknown as { seen: string[] }).seen; return s.length >= 2 && s.at(-1) === "Firm key copied."; }, null, { timeout: 5_000 });
  ok("QA-1429 (break m6): a second Copy empties the status line, then says \"Firm key copied.\" again (announced each time)", await w.evaluate(() => (window as unknown as { seen: string[] }).seen.includes("")));
  ok("QA-1429 pass (1440): Copy puts the firm key on the clipboard and says \"Firm key copied.\" in a status line", (await w.evaluate(() => navigator.clipboard.readText())) === key && (await w.locator("[data-copy-status]").innerText()) === "Firm key copied." && (await w.locator('[data-copy-button] [role="status"]').count()) === 1);
  await axe("Email confirmed (1440)", w); await shot(w, "ad2-confirmed-1440");
  await w.context().close();

  // ---------------------------------------------------------------------------------------- 390 px, keyboard only
  const ph = await newPage(390);
  await ph.goto(`${BASE}${phone.path}`); await ph.locator('[data-signup-verify="form"]').waitFor({ timeout: 20_000 });
  await noSideways("390 Confirm your email", ph);
  const box = await resendButton(ph).boundingBox();
  ok("QA-1428 pass (390): Send a new code is on the page and at least 44 px tall", (await resendButton(ph).count()) === 1 && !!box && box.height >= 44, box);
  await axe("Confirm your email (390)", ph); await shot(ph, "ad2-verify-390");
  await ph.locator("[data-signup-confirm]").focus(); await ph.keyboard.press("Tab");
  ok("QA-1428 pass (390, keyboard): Tab from Confirm my email reaches Send a new code", await ph.evaluate(() => document.activeElement?.hasAttribute("data-signup-resend-button")));
  await ph.keyboard.press("Enter"); await ph.locator('[data-signup-resend-words="sent"]').waitFor({ timeout: 10_000 });
  const phoneNew = linkOf((await mailOf(phoneEmail, NEW_CODE))[0].body);
  ok("QA-1428 pass (390): Enter sends a new code; the page says so and gives the wait in words; no sideways scroll", (await ph.locator("[data-signup-resend]").innerText()).includes("Only the newest code works") && /You can ask for another code in/.test(await ph.locator("[data-signup-resend]").innerText()));
  await noSideways("390 new code sent", ph); await axe("Confirm your email, new code sent (390)", ph); await shot(ph, "ad2-verify-new-code-390");
  await ph.keyboard.type(phoneNew.code); await ph.keyboard.press("Enter");
  await ph.locator('[data-signup-verify="done"]').waitFor({ timeout: 20_000 });
  const phoneKey = await ph.locator("[data-signup-firm-key]").innerText();
  await ph.getByRole("button", { name: "Copy firm key" }).click(); await ph.locator('[data-copy-status="yes"]').waitFor({ timeout: 10_000 });
  ok("QA-1429 pass (390): the newest code confirms; Copy firm key copies it and says so; the button is at least 44 px tall; no sideways scroll",
    (await ph.evaluate(() => navigator.clipboard.readText())) === phoneKey && ((await ph.getByRole("button", { name: "Copy firm key" }).boundingBox())?.height ?? 0) >= 44 && await ph.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await axe("Email confirmed (390)", ph); await shot(ph, "ad2-confirmed-390");
  await ph.context().close();

  // Review I3c: the route's own per-IP limit (20 in 10 minutes, Sample), last, as it shuts this IP's resends
  let tooMany = 0;
  for (let i = 0; i < 22 && !tooMany; i++) { const r = await post("signup/resend", { token: "B".repeat(43) }); if (r.status === 429 && r.body.code === "TOO_MANY") tooMany = i + 1; }
  ok("QA-1428 fail (review I3c, per-IP limit): Send a new code from one address is refused 429 \"Too many tries from here\" within 20 tries in all", tooMany > 0 && tooMany <= 21, tooMany);
  ok("CL-AD2: no page error on any page", errors.length === 0, errors);
} catch (e) {
  ok(`CL-AD2: the check ran to the end (${e instanceof Error ? e.message : String(e)})`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
