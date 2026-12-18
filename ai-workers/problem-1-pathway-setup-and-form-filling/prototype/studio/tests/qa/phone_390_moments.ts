// QA-RETEST 18 Dec (P-1080 addendum, Lead 10): the five filmed moments walked at 390 × 844 like a person, on an isolated
// copy (its own database and port, never :4400). Staging needs real sign-ins (password and authenticator code) that the qa
// lane may not handle, and no client can sign in there (design/staging-personas-2026-12-17.md), so this copy is the
// stand-in: the same app code as staging's deploy 131e19b35 (main 93bdc5cb4 differs only in records). Per moment:
// no sideways scroll, no clipped or overlapping text, targets ≥ 24 × 24 px (WCAG 2.5.8; inline links in a sentence are
// excepted, as the criterion says), focus visible on Tab, axe with 0 serious/critical, and the step completes.
//   M1 the client opens the client link (the family member's link, sent by Client A; the code step is exchanged by API,
//      never typed: the qa lane types no codes) → consent → the questions show.
//   M2 the questionnaire: the first empty text answer filled, Save and continue → saved (no error, answer stored).
//   M3 a document upload on the link page → the line says it is uploaded/checking/received.
//   M4 signing: the emailed signing link → I agree → Continue to sign → Sign on the stand-in page → signed.
//   M5 staff Home on a phone (the case officer).
// Sample people and synthetic files only; US$0; live AI off. Screenshots at device scale 2 (a person sees them):
// product/qa/reports/after-merge-20261217-2131/. Run from prototype/:
//   zsh studio/tools/isolated.sh qaph 4471 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qaph 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/phone_390_moments.ts 4471 xr_studio_qaph
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { cp1Family, CLIENT, OFFICER } from "../runtime/cp1-family.ts";
import { signSetup } from "../runtime/cp1-sign-setup.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_qaph";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "qa", "reports", "after-merge-20261217-2131"); mkdirSync(SHOTS, { recursive: true });
const AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
type Verdict = { moment: string; completes: boolean; hscroll: number; clipped: string[]; overlaps: string[]; small: string[]; focus: string; axe: string[]; shot: string; note: string };
const results: Verdict[] = [];
const failed: string[] = [];

/** The page-level checks a person would see at 390 px. */
async function look(p: Page, moment: string, shot: string, completes: boolean, note: string, scope?: string) {
  await p.waitForTimeout(400);
  const hscroll = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const geo = await p.evaluate((sel) => {
    const root = sel ? document.querySelector(sel) ?? document.body : document.body;
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[aria-hidden=true]") && !e.classList.contains("sr-only"); };
    const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""} "${(e.textContent ?? (e as HTMLInputElement).value ?? "").trim().slice(0, 40) || e.getAttribute("aria-label") || ""}"`;
    const clipped: string[] = [];
    for (const e of root.querySelectorAll("h1,h2,h3,p,span,a,button,label,dt,dd,li,td,th")) {
      if (!vis(e) || !(e.textContent ?? "").trim()) continue;
      const s = getComputedStyle(e);
      const hides = /(hidden|clip)/.test(s.overflowX + s.overflow) || s.textOverflow === "ellipsis";
      if (hides && e.scrollWidth > e.clientWidth + 1) clipped.push(name(e));
      const r = e.getBoundingClientRect(); if (r.right > window.innerWidth + 1 || r.left < -1) clipped.push(`off-screen ${name(e)}`);
    }
    const targets = [...root.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=radio],summary")].filter(vis);
    const small: string[] = [];
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      const inline = t.tagName === "A" && getComputedStyle(t).display === "inline" && !!t.parentElement && (t.parentElement.textContent ?? "").trim().length > (t.textContent ?? "").trim().length + 10;
      const box = (t as HTMLInputElement).type === "checkbox" || (t as HTMLInputElement).type === "radio" ? (t.closest("label")?.getBoundingClientRect() ?? r) : r;
      if (!inline && (box.width < 24 || box.height < 24)) small.push(`${name(t)} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    const overlaps: string[] = [];
    const boxes = targets.map((t) => [t, t.getBoundingClientRect()] as const);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, ra] = boxes[i], [b, rb] = boxes[j];
      if (a.contains(b) || b.contains(a) || a.closest("label")?.contains(b) || b.closest("label")?.contains(a)) continue;
      const pinned = (e: Element) => { for (let x: Element | null = e; x; x = x.parentElement) { const pos = getComputedStyle(x).position; if (pos === "fixed" || pos === "sticky") return true; } return false; };
      if (pinned(a) !== pinned(b)) continue;   // a pinned header over content scrolled under it is not an overlap a person sees
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 2 && h > 2) overlaps.push(`${name(a)} × ${name(b)}`);
    }
    return { clipped: [...new Set(clipped)].slice(0, 8), small: small.slice(0, 12), overlaps: overlaps.slice(0, 8) };
  }, scope ?? null);
  // Focus visible: Tab through the first 8 stops; each focused element must draw an outline, a ring (box-shadow) or a border change.
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const unseen: string[] = []; let stops = 0;
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press("Tab");
    const r = await p.evaluate(() => {
      const e = document.activeElement as HTMLElement | null; if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
      return { ring: !!ring, name: `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 30) || e.getAttribute("aria-label") || ""}"` };
    });
    if (!r) continue; stops++; if (!r.ring) unseen.push(r.name);
  }
  const controls = await p.locator("main a[href], main button, main input, main select, main textarea").count();
  const focus = stops === 0 && controls === 0 ? "no control on the page" : stops === 0 ? "no Tab stop reached" : unseen.length ? `no visible focus on ${unseen.join("; ")}` : `visible on ${stops} Tab stops`;
  await p.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
  const ax = await new AxeBuilder({ page: p }).withTags(AXE).analyze();
  const axe = ax.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  await p.screenshot({ path: join(SHOTS, shot), fullPage: true });
  const v: Verdict = { moment, completes, hscroll, ...geo, focus, axe, shot, note };
  results.push(v);
  const pass = completes && hscroll <= 0 && !geo.clipped.length && !geo.overlaps.length && !geo.small.length && !unseen.length && (stops > 0 || focus === "no control on the page") && !axe.length;
  if (!pass) failed.push(moment);
  console.log(`${pass ? "PASS" : "FAIL"}  ${moment}  ${JSON.stringify({ completes, hscroll, ...geo, focus, axe, note })}`);
}

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const phone = async () => { const c = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "reduce" });
  await c.addInitScript("window.__name = (f) => f;"); return c; };   // tsx names the page functions with __name
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "qaph");
  const { caseId, S, api, call } = F;
  const BASE = `http://localhost:${PORT}`;   // as the signing check on main: the stand-in frame is served for localhost
  // ---------------------------------------------------------------- M1 the client opens the client link
  const addr = `spouse.qaph.${F.run}@example.com`;
  const sent = await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: addr }, CLIENT);
  const inbox = async () => ((await call("GET", `/demo/inbox?address=${encodeURIComponent(addr)}`, undefined, null)).body?.messages ?? []) as { kind: string; link?: string; body?: string }[];
  const tok = /#t=([A-Za-z0-9_-]{43})/.exec((await inbox()).find((x) => x.kind === "link")?.link ?? "")?.[1] ?? "";
  const c1 = await phone(); const p1 = await c1.newPage(); p1.on("pageerror", (e) => errs.push(`M1: ${e.message}`));
  await p1.goto(`${BASE}/link#t=${tok}`); await p1.waitForLoadState("networkidle").catch(() => undefined);
  await look(p1, "M1a client link: first screen (code request)", "m1a-390-link-open.png", !!tok && (await p1.locator("main").count()) > 0, `link sent ${sent.status}; token ${tok ? "read" : "MISSING"}`);
  // The code step by API (the qa lane types no codes), then the link page with that session, as j_64 W8 does.
  await call("POST", "/link/code/send", { token: tok }, null);
  const code = (/code is (\d{3}) (\d{3})/.exec((await inbox()).find((x) => x.kind === "code")?.body ?? "") ?? []).slice(1).join("");
  const session = ((await call("POST", "/link/code", { token: tok, code }, null)).body?.session as string) ?? "";
  await c1.addInitScript((v) => { try { sessionStorage.setItem("xr-link-session", v); } catch { /* private */ } }, JSON.stringify({ session, case_id: caseId, subject_id: S }));
  const p1b = await c1.newPage(); p1b.on("pageerror", (e) => errs.push(`M1b: ${e.message}`));
  await p1b.goto(`${BASE}/link`); await p1b.waitForLoadState("networkidle").catch(() => undefined);
  const agree = p1b.getByRole("button", { name: /agree|continue|start/i }).first();
  const consentShown = await agree.isVisible().catch(() => false);
  if (consentShown) await look(p1b, "M1b client link: consent screen", "m1b-390-consent.png", true, "consent shown");
  if (consentShown) { await agree.click(); await p1b.waitForLoadState("networkidle").catch(() => undefined); }
  const questionsShown = await p1b.getByRole("heading", { name: "Your questions" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await look(p1b, "M1 client link: the questions show after consent", "m1-390-questions.png", !!session && questionsShown, `session ${session ? "ok" : "MISSING"}; consent ${consentShown ? "clicked" : "not asked"}`);
  // ---------------------------------------------------------------- M2 questionnaire filled and saved
  let saved = false, savedNote = "";
  if (questionsShown) {
    await p1b.getByRole("button", { name: /Continue where you left off/ }).or(p1b.getByRole("link", { name: /Continue where you left off/ })).first().click();
    await p1b.locator("main input[type=text], main input:not([type]), main textarea").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    await look(p1b, "M2a questionnaire: a part opened", "m2a-390-part.png", true, p1b.url().replace(BASE, ""));
    // Like a person (try 3): choose the marital status, answer the Yes/No question, Save and continue.
    const sel = p1b.locator("main select").first(); await sel.scrollIntoViewIfNeeded();
    const opt = (await sel.locator("option").allTextContents()).find((t) => /single/i.test(t)) ?? (await sel.locator("option").nth(1).textContent()) ?? "";
    await sel.selectOption({ label: opt.trim() });
    await p1b.getByRole("radio", { name: "No" }).first().check();
    const save = p1b.getByRole("button", { name: "Save and continue" });
    await save.scrollIntoViewIfNeeded();
    const resp = p1b.waitForResponse((r) => r.request().method() !== "GET" && /\/api\/link\//.test(r.url()), { timeout: 20_000 }).catch(() => null);
    await save.click(); const r = await resp;
    await p1b.waitForLoadState("networkidle").catch(() => undefined);
    const moved = await p1b.getByText(/Part 2 of/).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    const problem = await p1b.locator("[role=alert]").allTextContents();
    await look(p1b, "M2b questionnaire: after Save and continue", "m2b-390-after-save.png", moved, `moved to part 2: ${moved}`);
    // Saved means: back to part 1 in the same tab, reloaded, the choice is still there.
    await p1b.goto(`${BASE}/link?part=1`); await p1b.reload(); await p1b.locator("main select").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    const keptSel = await p1b.locator("main select").first().evaluate((e) => (e as HTMLSelectElement).selectedOptions[0]?.textContent ?? "").catch(() => "");
    const keptNo = await p1b.getByRole("radio", { name: "No" }).first().isChecked().catch(() => false);
    saved = !!r && r.status() < 400 && keptSel.trim() === opt.trim() && keptNo;
    savedNote = `chose "${opt.trim()}" and No; save answered ${r?.status() ?? "none"}; after reload: "${keptSel.trim()}", No ${keptNo ? "checked" : "NOT checked"}; alerts ${JSON.stringify(problem.slice(0, 2))}`;
  }
  await look(p1b, "M2 questionnaire filled and saved", "m2-390-saved.png", saved, savedNote);
  // ---------------------------------------------------------------- M3 a document upload
  await p1b.goto(`${BASE}/link`); await p1b.waitForLoadState("networkidle").catch(() => undefined);
  const up = p1b.locator("[data-link-upload]").first();
  const hasLine = await up.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  let uploaded = false, upNote = "no document line on the link page";
  if (hasLine) {
    await up.scrollIntoViewIfNeeded();
    const chooser = p1b.waitForEvent("filechooser", { timeout: 10_000 }).catch(() => null);
    await up.click(); const fc = await chooser;
    const pdf = textPdf(["Sample passport page (QA phone walk)"]);
    if (fc) await fc.setFiles({ name: "sample-passport.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
    else await p1b.locator("[data-link-upload-input]").first().setInputFiles({ name: "sample-passport.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) });
    uploaded = await p1b.getByText(/Uploaded|checking|Received|Sent ✓/).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
    upNote = `file chooser ${fc ? "opened" : "not opened (input set)"}; status words ${uploaded ? "shown" : "NOT shown"}`;
  }
  await look(p1b, "M3 document upload", "m3-390-upload.png", uploaded, upNote);
  await c1.close();
  // ---------------------------------------------------------------- M4 signing
  const G = await signSetup(F);
  const req = await G.send("Sample engagement addendum (QA phone)", G.personA);
  const link = req.id ? await G.tokenOf(G.emailA, req.id) : "";
  const c4 = await phone(); const p4 = await c4.newPage(); p4.on("pageerror", (e) => errs.push(`M4: ${e.message}`));
  await p4.goto(`${BASE}/sign/${link}`);
  const box = p4.getByLabel("I agree to sign this agreement electronically.");
  const opened = await box.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await look(p4, "M4a signing: the signing page opens", "m4a-390-sign-open.png", opened, `request ${req.status}; link ${link ? "read" : "MISSING"}`);
  let signed = false;
  if (opened) {
    await box.check(); await p4.getByRole("button", { name: "Continue to sign" }).click();
    await p4.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign" }).click({ timeout: 30_000 }).catch(() => undefined);
    console.log(`M4 frame src: ${await p4.locator("[data-signing-frame]").getAttribute("src").catch(() => "none")}`);
    signed = await p4.locator("[data-sign-state=signed]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  }
  await look(p4, "M4 signing: signed", "m4-390-signed.png", signed, `signed state ${signed ? "shown" : "NOT shown"}; stand-in signing page (P-561, no vendor)`);
  G.cleanup(); await c4.close();
  // ---------------------------------------------------------------- M5 staff Home on a phone
  const tok5 = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: OFFICER, secondStep: true })).body?.token as string;
  const c5 = await phone();
  await c5.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), tok5);
  const p5 = await c5.newPage(); p5.on("pageerror", (e) => errs.push(`M5: ${e.message}`));
  await p5.goto(`${BASE}/home`);
  const home = await p5.locator("main h1").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await look(p5, "M5 staff Home on a phone (case officer)", "m5-390-home.png", home, `h1 ${JSON.stringify((await p5.locator("main h1").first().textContent().catch(() => "")) ?? "")}`);
  await c5.close();
} finally {
  await browser.close();
}
writeFileSync(join(SHOTS, "phone-390.json"), JSON.stringify({ results, pageErrors: errs }, null, 2));
console.log(`page errors: ${errs.length ? errs.slice(0, 5).join(" | ") : "none"}`);
console.log(failed.length ? `FAILED moments: ${failed.join(" | ")}` : "all moments PASS");
process.exit(failed.length ? 1 : 0);
