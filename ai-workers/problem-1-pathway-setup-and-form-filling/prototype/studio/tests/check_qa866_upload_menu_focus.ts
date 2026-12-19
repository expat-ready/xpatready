// QA-866 (j_70 CS-D7 W2, red 3 nights): "the open line menu closes before the click". Cause, proven here: when a line's
// upload (or request) ends, the line hands focus back to its own ⋯ button. If the person has meanwhile opened ANOTHER line's
// menu, that focus move is a focus outside the open menu, and the menu closes under their pointer. j_70 uploads two files
// and opens the passport line's menu as soon as the second file is stored in the database, while the browser is still
// finishing that upload (the panel refresh, then the focus hand-back); on a loaded runner the hand-back lands after the
// menu opened. The walk only met a real product fault: a person who opens a menu while an upload finishes meets it too.
// Deterministic, no sleeps: line 1's upload answer is held at the network until line 2's menu is open, then released.
//   F1 pass (the fix): line 2's menu stays open after line 1's upload ends and the panel refreshes; its "History" opens.
//   F2 pass (review M1 kept, WCAG 2.4.3): with focus nowhere (the page), an upload that ends hands focus back to its ⋯.
// F1 FAILS with the QA-866 guard taken out of the upload's hand-back in checklist.tsx (follow: backIfHere → back); F2
// passes either way. The request's hand-back (run) takes the same guard; no step holds a request (review r1 N1).
// Synthetic Sample documents only; US$0, no model call, live AI off, never :4400. From prototype/:
//   zsh studio/tools/isolated.sh runtime_qa866 4594 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa866_upload_menu_focus.ts 4594 xr_studio_runtime_qa866
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { chromium, type Page, type Route } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4594), DBNAME = process.argv[3] ?? "xr_studio_runtime_qa866";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`, STUDIO = join(import.meta.dirname, "..");
process.argv[2] = String(PORT); process.argv[3] = DBNAME;
const { FAMILY, OFFICER, call, ok, openCase, rec, sql, signInStaff } = await import("../acceptance/lib/m3.ts");
const { textPdf } = await import("../acceptance/lib/fixtures.ts");

const vvOf = () => sql("select id from combination where combination_key='vv.single'") || null;
if (!vvOf()) for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"])
  try { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, f), String(PORT), DBNAME], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 }); }
  catch { /* the setups exit 1 on their own known gaps; what this check needs is asked below */ }
ok("QA-866 setup: the Visitor visa is released on this copy", !!vvOf());
const c = await openCase(vvOf()!, FAMILY);
const A = c.subjects["Sample Client A"];
type Line = { id: string; state: string };
const free = (((await call("GET", `/runtime/cases/${c.id}/checklist`, undefined, OFFICER)).body?.people ?? []) as { subject: string; lines: Line[] }[])
  .find((p) => p.subject === A)?.lines.filter((l) => l.state === "not_requested") ?? [];
ok("QA-866 setup: Client A has three document lines not yet requested", free.length >= 3, free.length);
const [L1, L2, L3] = free;
const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `Sample synthetic ${name} (QA-866)`])) });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, c.officer);
  ok("QA-866 setup: the case officer has the firm staff sign-in (the upload rail takes it)", await signInStaff(ctx, BASE, c.officer));
  const p: Page = await ctx.newPage();
  const row = (l: Line) => p.locator(`[data-documents-panel] [data-line="${l.id}"]`);
  /** The line is received and its ⋯ shows no spinner: the upload ended, the panel refreshed. */
  const ended = async (l: Line) => {
    await p.locator(`[data-documents-panel] [data-line="${l.id}"][data-state="received"]`).waitFor({ timeout: 30_000 });
    await row(l).locator("[data-line-busy]").waitFor({ state: "detached", timeout: 30_000 });
  };
  /** A wait the check relies on, failing loudly by name after `ms` (WAY-OF-WORKING: no silent wait). */
  const within = async <T,>(step: string, ms: number, w: Promise<T>): Promise<T> => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, no) => { t = setTimeout(() => no(new Error(`QA-866 ${step}: not within ${ms / 1000} s`)), ms); });
    try { return await Promise.race([w, limit]); } finally { clearTimeout(t); }
  };
  // The line hands focus back only once its whole refresh has answered (every case query the upload invalidates, the
  // slowest about 0.3 s): wait until no request is in flight, then let the hand-back's frame and task run.
  let inFlight = 0; const quiet: (() => void)[] = [];
  const settled = () => { if (inFlight === 0) quiet.splice(0).forEach((f) => f()); };
  p.on("request", () => { inFlight++; });
  const done = () => { inFlight = Math.max(0, inFlight - 1); settled(); };
  p.on("requestfinished", done); p.on("requestfailed", done);   // one literal per call: Page.on's overloads take no union (TS2769)
  const idle = (step: string) => within(`${step}: no request left in flight`, 30_000, new Promise<void>((r) => { quiet.push(r); settled(); }));
  /** Lets the line's focus hand-back run (it waits one frame and one task); twice, so it has certainly run. No clock wait. */
  const flush = () => p.evaluate("new Promise((r) => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(() => setTimeout(r, 0)), 0)))");   // a string: tsx's __name never reaches the page
  await p.goto(`${BASE}/cases/${c.id}/documents`); await row(L1).waitFor({ timeout: 60_000 });

  // F1: hold line 1's upload answer (the tus PATCH) until line 2's menu is open.
  let release: () => void = () => undefined, holding = true;
  const held = new Promise<void>((armed) => {
    void p.route("**/api/platform/files/uploads/**", async (route: Route) => {
      if (!holding || route.request().method() !== "PATCH") return route.continue();
      holding = false;
      await new Promise<void>((go) => { release = go; armed(); });
      await route.continue();
    });
  });
  await row(L1).locator("[data-upload-input]").setInputFiles(pdf("sample-one.pdf"));
  await within("F1: line 1's upload sends its PATCH", 30_000, held);
  await row(L2).locator("[data-line-menu]").click();
  const menu = p.locator("[role=menu]");
  await menu.waitFor({ timeout: 10_000 });
  release();
  await ended(L1); await idle("F1"); await flush();
  const active = await p.evaluate("document.activeElement && (document.activeElement.getAttribute('aria-label') || document.activeElement.getAttribute('role') || document.activeElement.tagName)");
  const open = await menu.isVisible(), expanded = await row(L2).locator("[data-line-menu]").getAttribute("aria-expanded");
  ok("QA-866 F1 pass: line 2's menu, opened while line 1's upload was finishing, stays open after that upload ends and the panel refreshes", open && expanded === "true", { open, expanded, active });
  if (open) {
    await p.locator('[role=menu] [data-action="history"]').click({ timeout: 5_000 });
    const history = await p.getByRole("dialog").first().waitFor({ timeout: 5_000 }).then(() => true, () => false);
    ok("QA-866 F1 pass: the person's click on the open menu's \"History\" lands (its dialog opens)", history, { history });
    await p.keyboard.press("Escape");
  } else ok("QA-866 F1 pass: the person's click on the open menu's \"History\" lands (its dialog opens)", false, "the menu had closed");

  // F2: focus nowhere (the page) while an upload ends: focus comes back to that line's ⋯ (review M1, WCAG 2.4.3).
  if (await p.locator("[role=dialog]").count()) await p.locator("[role=dialog]").first().waitFor({ state: "detached", timeout: 10_000 });
  await idle("F2 setup"); await flush();   // the closing dialog's own hand-back to line 2's ⋯ runs first
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await row(L3).locator("[data-upload-input]").setInputFiles(pdf("sample-three.pdf"));
  await ended(L3); await idle("F2"); await flush();
  const onIt = await row(L3).locator("[data-line-menu]").evaluate((b) => b === document.activeElement);
  ok("QA-866 F2 pass: with focus on the page, the line whose upload ended takes focus back on its ⋯", onIt, { active: await p.evaluate("document.activeElement && (document.activeElement.getAttribute('aria-label') || document.activeElement.tagName)") });
  await ctx.close();
} finally {
  await browser.close();
}
process.exit(rec.summary() ? 1 : 0);
