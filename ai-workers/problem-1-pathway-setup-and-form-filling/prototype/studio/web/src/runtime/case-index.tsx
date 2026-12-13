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
      // Review round 1, I3: a jump lands a section's target at the jump offset plus its own scroll margin (Notes has one),
      // so the line is that offset plus room. Round 2, I-5: a link just clicked stays current only while its section
      // still sits where the jump put it (or the page's end held it lower); any other move (a button, Back, a scroll)
      // lets the page's position decide again.
      const jump = 56 + (bar.current?.offsetHeight ?? 44) + 16, atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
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
    for (const e of mine) window.addEventListener(e, own, { passive: true });
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); for (const e of mine) window.removeEventListener(e, own); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const go = (key: string, target: string) => () => { picked.current = key; setCurrent(key); requestAnimationFrame(() => { const el = document.getElementById(target); if (el) focusTarget(el); }); };
  return (
    <nav aria-label="On this page" ref={bar} className="sticky top-14 z-20 -mx-4 border-b border-border bg-surface/95 px-4 backdrop-blur md:-mx-6 md:px-6" data-case-index>
      <ul className="flex gap-1 overflow-x-auto py-1.5 [scrollbar-width:thin]">
        {CASE_SECTIONS.map((s) => (
          <li key={s.key} className="shrink-0">
            <a href={`#${s.target}`} onClick={go(s.key, s.target)} aria-current={current === s.key ? "location" : undefined} data-case-index-link={s.key}
              className={cn("inline-flex min-h-8 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-primary/40",
                current === s.key ? "bg-primary/10 text-text-link" : "text-text-muted")}>{s.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
