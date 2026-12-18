// IR-6 (concept §1 S2, S3, S6; BR-5, BR-6): the case page's sticky in-page index, "On this page". One row of at most 8
// links, just below the frame's 56 px bar; at narrow widths the row scrolls on its own (never the page sideways). A link is
// a plain in-page address (#documents), so the address and Back follow the reader; after the jump the section takes the
// focus. The current section is marked aria-current="location". The case page's jump offset grows by the index's height
// through --case-jump (styles/index.css reads it; only this page sets it), so a heading is never under either bar
// (WCAG 2.4.11). On load with an address, the page goes there once the panels above it have drawn, and stops following
// as soon as the reader scrolls, types or clicks.
import * as React from "react";
import { cn } from "@/lib/utils";
import { CASE_SECTIONS } from "./case-overview-rules";

const focusTarget = (el: HTMLElement) => {
  if (!el.matches("a, button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
};

/** The address's section once the page has drawn: re-placed while panels above it still load, for at most 6 s. */
export function useJumpOnLoad(ready: boolean, hash: string) {
  React.useEffect(() => {
    // Break round 1, I1: a malformed address (#%) is ignored, never thrown (the questionnaire guards the same read).
    let id = ""; try { id = decodeURIComponent(hash.replace(/^#/, "")); } catch { id = ""; }
    if (!ready || !id) return;
    let stopped = false, last = -1, still = 0;
    const stop = () => { stopped = true; };
    const events = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    for (const e of events) window.addEventListener(e, stop, { once: true, passive: true });
    const tick = window.setInterval(() => {
      const el = document.getElementById(id);
      if (stopped || !el) { if (stopped) window.clearInterval(tick); return; }
      const top = el.getBoundingClientRect().top + window.scrollY;
      if (Math.abs(top - last) > 1) { el.scrollIntoView({ block: "start" }); last = top; still = 0; } else if (++still > 6) window.clearInterval(tick);
    }, 150);
    const end = window.setTimeout(() => window.clearInterval(tick), 6000);
    return () => { window.clearInterval(tick); window.clearTimeout(end); for (const e of events) window.removeEventListener(e, stop); };
  }, [ready, hash]);
}

export function CaseIndex() {
  const bar = React.useRef<HTMLElement>(null);
  const [current, setCurrent] = React.useState<string>("overview");
  const picked = React.useRef<string | null>(null);
  // BR-6: the jump offset on this page only: the frame's bar (3.5rem) + the index + a little room.
  React.useLayoutEffect(() => {
    const root = document.documentElement, set = () => root.style.setProperty("--case-jump", `${56 + (bar.current?.offsetHeight ?? 44) + 16}px`);
    set(); const ro = new ResizeObserver(set); if (bar.current) ro.observe(bar.current);
    return () => { ro.disconnect(); root.style.removeProperty("--case-jump"); };
  }, []);
  // The current section: the last one whose top has passed the bars (read on scroll; the sections are few).
  React.useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      // UI-6: a read while the page is hidden (its workspace panel not shown yet: every box is 0 × 0 at the top) would mark
      // the last section; it waits until the row has a size.
      if (!bar.current?.offsetHeight) return;
      // Review round 1, I3: a jump lands a section's target at the jump offset plus its own scroll margin (Notes has one),
      // so the line is that offset plus room. Round 2, I-5: a link just clicked stays current only while its section
      // still sits where the jump put it (or the page's end held it lower); any other move (a button, Back, a scroll)
      // lets the page's position decide again.
      // UI-6: "at the end" only once the reader has scrolled; at the top of a page still short (its panels loading) the first
      // tab is current, never the last (the row is above the fold now, so a wrong mark is the first thing seen).
      const jump = 56 + (bar.current?.offsetHeight ?? 44) + 16, atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (picked.current) {
        const t = document.getElementById(CASE_SECTIONS.find((x) => x.key === picked.current)?.target ?? "");
        const top = t?.getBoundingClientRect().top ?? -1e9, want = jump + (t ? parseFloat(getComputedStyle(t).scrollMarginTop) || 0 : 0);
        if (Math.abs(top - want) <= 8 || (atEnd && top > want && top < window.innerHeight)) { setCurrent(picked.current); return; }
        picked.current = null;
      }
      const line = jump + 32; let now: string = CASE_SECTIONS[0].key;
      for (const s of CASE_SECTIONS) {
        const el = document.querySelector<HTMLElement>(`[data-case-section="${s.key}"]`), t = document.getElementById(s.target);
        const margin = t ? parseFloat(getComputedStyle(t).scrollMarginTop) || 0 : 0;
        if (el && el.getBoundingClientRect().top - margin <= line) now = s.key;
      }
      if (atEnd) now = CASE_SECTIONS.at(-1)!.key;
      setCurrent(now);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    const own = () => { picked.current = null; };
    const mine = ["wheel", "touchstart", "keydown"] as const;
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); on();
    // UI-6: the panels load after the Overview and move the sections, and the page can be shown after it drew; the mark is
    // read again when the case page's own box changes (the body keeps the screen's size, so it is not the one watched).
    const grow = new ResizeObserver(on); grow.observe(bar.current?.parentElement ?? document.body); if (bar.current) grow.observe(bar.current);
    for (const e of mine) window.addEventListener(e, own, { passive: true });
    return () => { grow.disconnect(); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); for (const e of mine) window.removeEventListener(e, own); if (raf) cancelAnimationFrame(raf); };
  }, []);
  // UI-6 (UI-SHELL-POLISH §2.3, gap G5; UXL-10): when the row is wider than the screen it scrolls sideways on its own,
  // fades at the edge where more tabs wait (so it shows that it scrolls), and keeps the current tab in view.
  const row = React.useRef<HTMLUListElement>(null);
  const [more, setMore] = React.useState({ left: false, right: false });
  React.useEffect(() => {
    const ul = row.current; if (!ul) return;
    const read = () => setMore({ left: ul.scrollLeft > 1, right: ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 1 });
    read(); ul.addEventListener("scroll", read, { passive: true }); const ro = new ResizeObserver(read); ro.observe(ul);
    return () => { ul.removeEventListener("scroll", read); ro.disconnect(); };
  }, []);
  React.useEffect(() => {
    const ul = row.current, a = ul?.querySelector<HTMLElement>(`[data-case-index-link="${current}"]`);
    if (!ul || !a || ul.scrollWidth <= ul.clientWidth) return;
    const l = a.offsetLeft - ul.offsetLeft, r = l + a.offsetWidth, pad = 24;
    if (l - pad < ul.scrollLeft) ul.scrollTo({ left: Math.max(0, l - pad) });
    else if (r + pad > ul.scrollLeft + ul.clientWidth) ul.scrollTo({ left: r + pad - ul.clientWidth });
  }, [current]);
  const go = (key: string, target: string) => () => { picked.current = key; setCurrent(key); requestAnimationFrame(() => { const el = document.getElementById(target); if (el) focusTarget(el); }); };
  return (
    <nav aria-label="On this page" ref={bar} className="sticky top-14 z-20 -mx-4 border-b border-border bg-surface/95 px-4 backdrop-blur md:-mx-6 md:px-6" data-case-index>
      <div className="relative">
      <ul ref={row} className="flex gap-1 overflow-x-auto py-1.5 [scrollbar-width:thin]" data-case-index-row>
        {CASE_SECTIONS.map((s) => (
          <li key={s.key} className="shrink-0">
            <a href={`#${s.target}`} onClick={go(s.key, s.target)} aria-current={current === s.key ? "location" : undefined} data-case-index-link={s.key}
              className={cn("inline-flex min-h-8 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-primary/40",
                current === s.key ? "bg-primary/10 text-text-link" : "text-text-muted")}>{s.label}</a>
          </li>
        ))}
      </ul>
      {more.left ? <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-surface to-transparent" data-case-index-fade="left" /> : null}
      {more.right ? <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface to-transparent" data-case-index-fade="right" /> : null}
      </div>
    </nav>
  );
}
