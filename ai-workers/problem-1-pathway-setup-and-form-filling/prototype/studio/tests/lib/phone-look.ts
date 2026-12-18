// P-1080 (Lead 10's addendum to the qa retest, 18 Dec): what a person checks on one screen of a phone at 390 × 844, as
// one function both phone walks use (the staging walk's --phone mode, tests/check_r15_staging_walk.ts, and the qa lane's
// copy walk). Per screen: no sideways scroll; no clipped text (cut by overflow or an ellipsis) and nothing pushed off the
// screen's edge; no two controls overlapping (a pinned header over content scrolled under it excepted); every control at
// least 24 × 24 px (WCAG 2.2 SC 2.5.8; an inline link inside a sentence excepted, as the criterion says); focus visible
// on the first 8 Tab stops (an outline or a ring); axe (WCAG 2.2 AA) with no serious or critical violation. Reads the
// page only: it types nothing, opens nothing and prints nothing itself.
import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";
import { createRequire } from "node:module";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

export const PHONE = { width: 390, height: 844 } as const;
const AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** A 390 × 844 touch context. tsx names page functions with __name; the page is given a no-op one so they run there. */
export async function phoneContext(browser: Browser, extra: BrowserContextOptions = {}): Promise<BrowserContext> {
  const c = await browser.newContext({ viewport: { ...PHONE }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "reduce", ...extra });
  await c.addInitScript("window.__name = (f) => f;");
  return c;
}

export type PhoneLook = { pass: boolean; hscroll: number; clipped: string[]; overlaps: string[]; small: string[]; focus: string; axe: string[]; problems: string[] };

/** The checks above on the page as it is now. `scope` limits the clip, overlap and size checks to one part of the page. */
export async function phoneLook(p: Page, scope?: string): Promise<PhoneLook> {
  await p.evaluate("window.__name = window.__name || ((f) => f);").catch(() => undefined);
  await p.waitForTimeout(400);
  const hscroll = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const geo = await p.evaluate((sel) => {
    const root = sel ? document.querySelector(sel) ?? document.body : document.body;
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !e.closest("[aria-hidden=true]") && !e.classList.contains("sr-only"); };
    const name = (e: Element) => `${e.tagName.toLowerCase()} "${((e.textContent ?? "").trim().slice(0, 40)) || e.getAttribute("aria-label") || ""}"`;
    const clipped: string[] = [];
    for (const e of root.querySelectorAll("h1,h2,h3,p,span,a,button,label,dt,dd,li,td,th")) {
      if (!vis(e) || !(e.textContent ?? "").trim()) continue;
      const s = getComputedStyle(e);
      const hides = /(hidden|clip)/.test(s.overflowX + s.overflow) || s.textOverflow === "ellipsis";
      if (hides && e.scrollWidth > e.clientWidth + 1) clipped.push(`cut ${name(e)}`);
      const r = e.getBoundingClientRect(); if (r.right > window.innerWidth + 1 || r.left < -1) clipped.push(`off the screen's edge ${name(e)}`);
    }
    const targets = [...root.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=link],[role=checkbox],[role=radio],summary")].filter(vis);
    const small: string[] = [];
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      const inline = t.tagName === "A" && getComputedStyle(t).display === "inline" && !!t.parentElement && (t.parentElement.textContent ?? "").trim().length > (t.textContent ?? "").trim().length + 10;
      const tick = (t as HTMLInputElement).type === "checkbox" || (t as HTMLInputElement).type === "radio";
      const box = tick ? (t.closest("label")?.getBoundingClientRect() ?? r) : r;
      if (!inline && (box.width < 24 || box.height < 24)) small.push(`${name(t)} ${Math.round(box.width)}×${Math.round(box.height)}`);
    }
    const pinned = (e: Element) => { for (let x: Element | null = e; x; x = x.parentElement) { const pos = getComputedStyle(x).position; if (pos === "fixed" || pos === "sticky") return true; } return false; };
    const overlaps: string[] = [];
    const boxes = targets.map((t) => [t, t.getBoundingClientRect()] as const);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, ra] = boxes[i], [b, rb] = boxes[j];
      if (a.contains(b) || b.contains(a) || a.closest("label")?.contains(b) || b.closest("label")?.contains(a)) continue;
      if (pinned(a) !== pinned(b)) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 2 && h > 2) overlaps.push(`${name(a)} over ${name(b)}`);
    }
    return { clipped: [...new Set(clipped)].slice(0, 10), small: small.slice(0, 10), overlaps: overlaps.slice(0, 10) };
  }, scope ?? null);
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const unseen: string[] = []; let stops = 0;
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press("Tab");
    const r = await p.evaluate(() => {
      const e = document.activeElement as HTMLElement | null; if (!e || e === document.body) return null;
      const s = getComputedStyle(e);
      const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (!!s.boxShadow && s.boxShadow !== "none");
      return { ring, name: `${e.tagName.toLowerCase()} "${((e.textContent ?? "").trim().slice(0, 30)) || e.getAttribute("aria-label") || ""}"` };
    });
    if (!r) continue; stops++; if (!r.ring) unseen.push(r.name);
  }
  const controls = await p.locator("a[href], button, input, select, textarea").count();
  const focus = stops === 0 && controls === 0 ? "no control on the page" : stops === 0 ? "no Tab stop reached" : unseen.length ? `no visible focus on ${unseen.join("; ")}` : `visible on ${stops} Tab stops`;
  await p.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
  const ax = await new AxeBuilder({ page: p }).withTags(AXE).analyze();
  const axe = ax.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  const problems = [
    ...(hscroll > 0 ? [`the page scrolls sideways by ${hscroll} px`] : []),
    ...geo.clipped, ...geo.overlaps.map((o) => `overlap: ${o}`), ...geo.small.map((s) => `under 24 × 24 px: ${s}`),
    ...(stops === 0 && controls > 0 ? ["no Tab stop reached"] : []), ...unseen.map((u) => `no visible focus: ${u}`),
    ...axe.map((a) => `axe ${a}`),
  ];
  return { pass: problems.length === 0, hscroll, ...geo, focus, axe, problems };
}
