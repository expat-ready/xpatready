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

/** Runs in the page: watches for the confirm dialog and answers it with the page's current choice. */
function watchConfirms(first: boolean | null) {
  const w = window as unknown as { __ir15Auto?: boolean | null; __ir15Asked?: string[]; __ir15On?: boolean };
  if (w.__ir15On) return;
  w.__ir15On = true;
  w.__ir15Asked = [];
  try { const s = sessionStorage.getItem("__ir15Auto"); w.__ir15Auto = s === null ? first : s === "null" ? null : s === "true"; } catch { w.__ir15Auto = first; }
  const look = () => {
    const d = document.querySelector<HTMLElement>("[data-confirm-dialog]");
    if (!d || d.dataset.ir15Seen || w.__ir15Auto == null) return;
    d.dataset.ir15Seen = "1";
    w.__ir15Asked!.push((d.querySelector("h2")?.textContent ?? "").trim());
    const yes = w.__ir15Auto;
    setTimeout(() => d.querySelector<HTMLButtonElement>(yes ? "[data-confirm-yes]" : "[data-confirm-no]")?.click(), 0);
  };
  const start = () => { new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true }); look(); };
  if (document.documentElement) start(); else document.addEventListener("readystatechange", start, { once: true });
}

const installed = new WeakSet<Page>();
/** Answers every confirm question on `page` with yes (true) or no (false); null stops answering. */
export async function autoConfirm(page: Page, yes: boolean | null): Promise<void> {
  if (!installed.has(page)) { installed.add(page); await page.addInitScript(watchConfirms, yes); }
  await page.evaluate(watchConfirms, yes).catch(() => undefined);   // the page already open (none before the first navigation)
  await page.evaluate((v) => {
    const w = window as unknown as { __ir15Auto?: boolean | null };
    w.__ir15Auto = v;
    try { sessionStorage.setItem("__ir15Auto", String(v)); } catch { /* about:blank */ }
  }, yes).catch(() => undefined);
}

/** The questions answered on `page` by autoConfirm since the last call (and clears the list). */
export async function confirmsAsked(page: Page): Promise<string[]> {
  return page.evaluate(() => { const w = window as unknown as { __ir15Asked?: string[] }; const a = w.__ir15Asked ?? []; w.__ir15Asked = []; return a; });
}
