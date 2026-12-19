// GJ10-SCREENS (R1.80, P-1100): the screen helpers GJ10's check (tests/qa/check_qa_gj10_portal_screens.ts) builds its
// client, case and mail on. Nothing here writes by API or SQL: a person is signed in through the /sign-in picker, the
// programs come from the Demo menu, and every email is read on the demo inbox page (/inbox), as a person reads their mail.
// Reads by SELECT are the caller's. The older fixtures (cp1-family.ts, cp1-sign-setup.ts) stay as they are for their own
// checks. Sample people and synthetic files only; US$0.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, Page } from "playwright";

/** A fresh browser context signed in as `actor` through the /sign-in picker (the staff pages get their session there, SE-2). */
export async function signInAs(browser: Browser, base: string, actor: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(`${base}/sign-in`);
  const card = p.locator(`[data-sign-in-as="${actor}"]`);
  await card.or(p.locator("[data-sign-in-more] summary")).first().waitFor({ timeout: 30_000 });
  if (!(await card.isVisible())) await p.locator("[data-sign-in-more] summary").click();
  await card.click();
  await p.waitForURL((u) => u.pathname !== "/sign-in", { timeout: 30_000 }).catch(() => undefined);
  return p;
}

/** Demo › "Load the configured checkpoint…" (the six combinations, released: the starting point a firm's cases open on).
 *  Only when no program exists yet (the menu offers it only then); `released()` is the caller's SELECT. */
export async function loadConfiguredByMenu(p: Page): Promise<boolean> {
  await p.getByRole("button", { name: "Demo" }).click();
  const item = p.getByRole("menuitem", { name: "Load the configured checkpoint…" });
  if ((await item.count()) === 0 || (await item.getAttribute("aria-disabled")) === "true" || (await item.getAttribute("data-disabled")) !== null) { await p.keyboard.press("Escape"); return false; }
  await item.click();
  const d = p.getByRole("dialog", { name: "Load the configured checkpoint?" });
  await d.getByRole("button", { name: "Load the configured checkpoint" }).click();
  return d.waitFor({ state: "detached", timeout: 420_000 }).then(() => true, () => false);
}

/** The demo inbox page for one address: the newest message whose subject matches (the page lists newest first), its text
 *  and its "Open your link" (`withLink`: only a message that has one). `more`: wait until more than that many such messages are listed (a new one after a send). */
export async function readMail(p: Page, base: string, address: string, subject: RegExp, opts: { more?: number; timeout?: number; withLink?: boolean } = {}) {
  const until = Date.now() + (opts.timeout ?? 45_000);
  if (!p.url().includes("/inbox") || new URL(p.url()).searchParams.get("address") !== address) {
    await p.goto(`${base}/inbox`);
    await p.getByLabel("Email address").fill(address);
    await p.getByRole("button", { name: "Open" }).click();
  }
  // The page refreshes itself every 5 s; a message that is not there yet is waited for, never fetched another way.
  while (Date.now() < until) {
    const all = p.getByRole("listitem").filter({ has: p.locator("p.font-semibold", { hasText: subject }) });
    const items = opts.withLink ? all.filter({ has: p.getByRole("link", { name: "Open your link" }) }) : all;
    const n = await items.count();
    if (n > (opts.more ?? 0)) {
      const link = items.first().getByRole("link", { name: "Open your link" });
      return { text: await items.first().innerText(), item: items.first(), link: (await link.count()) ? link : null, n };
    }
    await p.waitForTimeout(1_000);   // Flaky-reason: a poll on the inbox page while the jobs runner sends the mail (1 s, 45 s cap)
  }
  return null;
}
/** How many messages matching `subject` the inbox page lists now for its address (0 when none). */
export const mailCount = async (p: Page, subject: RegExp) => p.getByRole("listitem").filter({ has: p.locator("p.font-semibold", { hasText: subject }) }).count();

/** A synthetic one-page PDF a person would choose from their computer (never a real document). */
export function samplePdf(dir: string, name: string, words: string): string {
  const path = join(dir, name);
  const body = `BT /F1 12 Tf 72 720 Td (${words.replace(/[()\\]/g, "")}) Tj ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let pdf = "%PDF-1.4\n"; const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  writeFileSync(path, pdf, "latin1");
  return path;
}

/** The case page's tab that holds `key`'s panels (UI-9: Overview, People, Documents …, each its own address). Before the tabs
 *  every panel is on the one page, so there is nothing to press. */
export async function openCaseTab(p: Page, caseId: string, key: "overview" | "people" | "documents"): Promise<void> {
  // UI-6 can keep a hidden copy of a case page: the visible tab row of this case only.
  const tab = p.locator(`[data-case-tabs-of="${caseId}"]:visible [data-case-tab="${key}"]`);
  if (await tab.count()) { await tab.click(); await p.waitForURL((u) => key === "overview" ? /\/cases\/[0-9a-f-]{36}$/.test(u.pathname) : u.pathname.endsWith(`/${key}`), { timeout: 20_000 }).catch(() => undefined); }
}
