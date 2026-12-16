// J57-RED-CAUSE (R1.57; run 49657726587, 15 Dec 21:58 UTC, on #7032's merge): j_57's step "W5: the return page says the
// payment is being confirmed until the processor's event" read the return page's words once, at once, with no wait. The
// return page (web/src/modules/client-money/pay/pay-page.tsx, PayDonePage) first shows "Checking the invoice…"
// ([data-pay-state="loading"]) while it reads the invoice, so a read that lands before that answer finds neither "being
// confirmed" nor "Payment received" and the walk is red though the payment, the event and the booking all pass. The walk
// now reads through tests/journeys/pay-return.ts returnPageWords(), which waits for the page to leave its loading state.
// Each rule a pass and a fail, on a stand-in page with the page's own words and markers (contract.ts), no server:
//   R1 a slow invoice read (600 ms): the read at once sees only "Checking the invoice…" (the red's cause, kept as the
//      fail case); returnPageWords waits and returns the confirmed words;
//   R2 an answer already there: returned at once, unchanged;
//   R3 a page that never leaves loading: returnPageWords fails loudly, naming the state it saw (no silent catch);
//   R4 j_57.ts reads W5's words only through returnPageWords (no bare innerText of main on the W5 line).
// No network, no key, US$0. Run from prototype/:  tsx studio/tests/check_j57_return_wait.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { CONFIRMING, RECEIVED } from "../web/src/modules/client-money/pay/contract.ts";
import { CONFIRMED_WORDS, returnPageWords } from "./journeys/pay-return.ts";

let failed = 0, passed = 0;
const ok = (name: string, cond: boolean, why = "") => { if (cond) { passed++; console.log(`PASS ${name}`); } else { failed++; console.log(`FAIL ${name}${why ? `: ${why}` : ""}`); } };

const LOADING = `<main><p role="status" data-pay-state="loading">Checking the invoice…</p></main>`;
const DONE = `<main><h1 data-pay-state="done">${RECEIVED}</h1><p data-pay-confirming>${CONFIRMING} Invoice INV-0001: <strong>being confirmed</strong>.</p></main>`;
/** The return page as the browser sees it: loading first, the answer after `ms` (never when ms is null). The answer is
 *  handed to the page as data (evaluate's argument), never built into script text (CodeQL js/bad-code-sanitization). */
const show = async (p: Page, ms: number | null) => {
  await p.setContent(`<!doctype html><body>${LOADING}</body>`);
  if (ms !== null) await p.evaluate(({ html, wait }) => { setTimeout(() => { document.body.innerHTML = html; }, wait); }, { html: DONE, wait: ms });
};

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  const p = await browser.newPage();

  await show(p, 600);
  const atOnce = await p.locator("main").innerText();
  ok("R1 fail (the cause): read at once, a slow return page shows only its loading words, neither confirmed word", /Checking the invoice/.test(atOnce) && !CONFIRMED_WORDS.test(atOnce), atOnce);
  const waited = await returnPageWords(p);
  ok("R1: returnPageWords waits for the page to leave loading and returns the confirmed words", CONFIRMED_WORDS.test(waited) && waited.includes(RECEIVED) && /being confirmed/.test(waited), waited);

  await p.setContent(`<!doctype html><body>${DONE}</body>`);
  const t0 = Date.now(), ready = await returnPageWords(p);
  ok("R2: an answer already on the page is returned at once", CONFIRMED_WORDS.test(ready) && Date.now() - t0 < 2_000, `${Date.now() - t0} ms`);

  await show(p, null);
  let threw = "";
  try { await returnPageWords(p, 800); } catch (e) { threw = (e as Error).message; }
  ok("R3 fail: a page that never leaves loading fails loudly, naming what it showed", /still loading after 800 ms/.test(threw) && /Checking the invoice/.test(threw), threw || "no error");

  const walk = readFileSync(join(import.meta.dirname, "journeys", "j_57.ts"), "utf8");
  const w5 = walk.split("\n").filter((l) => l.includes("the return page says the payment is being confirmed"));
  ok("R4: j_57's W5 line reads the page through returnPageWords, with no bare innerText of main", w5.length === 1 && !/innerText\(/.test(w5[0]) && /returnPageWords\(c\)/.test(walk) && /CONFIRMED_WORDS\.test\(/.test(w5[0]), `${w5.length} line(s)`);
} finally { await browser.close(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
