// IR-15: the app asks its own confirm dialog (web/src/components/ui/confirm-dialog.tsx) where it used window.confirm,
// so a browser check answers it by its buttons, not by page.on("dialog"). Two ways:
//  * answerConfirm(page, yes): wait for the dialog, read its question, click Discard (yes) or Keep editing (no).
//  * autoConfirm(page, yes): answer every question on this page from now on, as page.on("dialog", d => d.accept())
//    did (it survives a reload); confirmsAsked(page) lists the questions answered so far.
import type { Page } from "playwright";

const DIALOG = "[data-confirm-dialog]";

/** The question on the open confirm dialog (its title), or "" when none opens within `timeout` ms. */
export async function confirmQuestion(page: Page, timeout = 5_000): Promise<string> {
  const d = page.locator(DIALOG);
  if (!(await d.waitFor({ state: "visible", timeout }).then(() => true, () => false))) return "";
  return (await d.getByRole("heading").first().innerText()).trim();
}

/** The question and its second line on the open confirm dialog, or "" when none opens within `timeout` ms. */
export async function confirmWords(page: Page, timeout = 5_000): Promise<string> {
  if (!(await confirmQuestion(page, timeout))) return "";
  return (await page.locator(DIALOG).innerText()).replace(/\s+/g, " ").trim();
}

/** Waits for the confirm dialog, answers it and returns its question ("" when none opened: nothing is clicked). */
export async function answerConfirm(page: Page, yes: boolean, timeout = 5_000): Promise<string> {
  const asked = await confirmQuestion(page, timeout);
  if (!asked) return "";
  await page.locator(`${DIALOG} ${yes ? "[data-confirm-yes]" : "[data-confirm-no]"}`).click();
  await page.locator(DIALOG).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  return asked;
}

/** Runs in the page: watches for the confirm dialog and answers it with the page's current choice. Kept as plain script
 *  text: tsx would wrap a named function passed to the page with a `__name` helper the page does not have. */
const WATCH = (first: boolean | null) => `(() => {
  const w = window, first = ${JSON.stringify(first)};
  if (w.__ir15On) return;
  w.__ir15On = true;
  w.__ir15Asked = [];
  try { const s = sessionStorage.getItem("__ir15Auto"); w.__ir15Auto = s === null ? first : s === "null" ? null : s === "true"; } catch (e) { w.__ir15Auto = first; }
  const look = function () {
    const d = document.querySelector("[data-confirm-dialog]");
    if (!d || d.dataset.ir15Seen || w.__ir15Auto == null) return;
    d.dataset.ir15Seen = "1";
    w.__ir15Asked.push(((d.querySelector("h2") || {}).textContent || "").trim());
    const yes = w.__ir15Auto;
    setTimeout(function () { const b = d.querySelector(yes ? "[data-confirm-yes]" : "[data-confirm-no]"); if (b) b.click(); }, 0);
  };
  const start = function () { new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true }); look(); };
  if (document.documentElement) start(); else document.addEventListener("readystatechange", start, { once: true });
})();`;

const installed = new WeakSet<Page>();
/** Answers every confirm question on `page` with yes (true) or no (false); null stops answering. */
export async function autoConfirm(page: Page, yes: boolean | null): Promise<void> {
  if (!installed.has(page)) { installed.add(page); await page.addInitScript({ content: WATCH(yes) }); }
  await page.evaluate(WATCH(yes)).catch(() => undefined);   // the page already open (none before the first navigation)
  await page.evaluate(`(() => { window.__ir15Auto = ${JSON.stringify(yes)}; try { sessionStorage.setItem("__ir15Auto", ${JSON.stringify(String(yes))}); } catch (e) { /* about:blank */ } })()`).catch(() => undefined);
}

/** The questions answered on `page` by autoConfirm since the last call (and clears the list). */
export async function confirmsAsked(page: Page): Promise<string[]> {
  return page.evaluate("(() => { const a = window.__ir15Asked || []; window.__ir15Asked = []; return a; })()") as Promise<string[]>;
}
