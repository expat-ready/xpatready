// J57-RED-CAUSE (R1.57): how a walk reads the client's return page (/money/pay/:token/done, PayDonePage in
// web/src/modules/client-money/pay/pay-page.tsx). That page shows "Checking the invoice…" ([data-pay-state="loading"])
// while it reads the invoice, then its answer under another data-pay-state. A walk that reads the words at once can land
// in the loading state (run 49657726587: j_57 W5 red 185 ms after the return, everything after it green), so the words
// are read only once the page has left loading. A page still loading at the time-out fails loudly with what it showed.
// Test: tests/check_j57_return_wait.ts.
import type { Page } from "playwright";

/** The return page's two confirmed wordings (contract.ts CONFIRMING and RECEIVED). */
export const CONFIRMED_WORDS = /being confirmed|payment received/i;

/** The return page's words once it has left its loading state; throws when it has not within `timeout` ms. */
export async function returnPageWords(p: Page, timeout = 30_000): Promise<string> {
  const settled = p.locator('[data-pay-state]:not([data-pay-state="loading"])').first();
  try { await settled.waitFor({ state: "attached", timeout }); }
  catch { throw new Error(`the return page was still loading after ${timeout} ms: "${(await p.locator("body").innerText().catch(() => "")).slice(0, 200)}"`); }
  return p.locator("main").innerText();
}
