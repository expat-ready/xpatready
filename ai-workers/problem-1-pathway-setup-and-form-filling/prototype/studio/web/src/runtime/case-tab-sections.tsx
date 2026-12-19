// UI-9 (UI-SHELL-POLISH concept §11.3, P-1060): the sections inside one case tab, with a sticky "On this tab" list on the
// left that marks the section in view (a scroll-spy). It is drawn as a vertical list of in-page links, never as tabs, so
// a highlight that moves with the scroll never reads as tabs switching by themselves (the fault IR-6's index had: §11.3
// "Before"). The sections are the headings the section components already draw (TAB_SECTIONS, by id): only those on the
// page are listed, and a tab with fewer than two shows no list. Below 1280 px there is no list (casedocs-390; csd5 at 1024): the
// sections simply follow each other. A link is a plain in-page address (#documents-h), so Back follows the reader; after
// the jump the section's heading takes the focus. The section in view is marked aria-current="location".
import * as React from "react";
import { cn } from "@/lib/utils";
import { TAB_SECTIONS, currentSection, type CaseTabKey } from "./case-tabs-rules";

const focusTarget = (el: HTMLElement) => {
  if (!el.matches("a, button, input, select, textarea, [tabindex]")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
};
/** The line a section's top must pass to be the one in view: the page's own scroll padding (the sticky header) + room. */
const spyLine = () => (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 72) + 32;

/** The tab's sections present on the page, in page order; read again while the tab's panels load. */
function usePresentSections(tab: CaseTabKey, box: React.RefObject<HTMLElement | null>, active: boolean) {
  const [ids, setIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (!active || !box.current) return;
    const root = box.current;
    const read = () => {
      const now = TAB_SECTIONS[tab].filter((s) => root.querySelector(`#${CSS.escape(s.id)}`)).map((s) => s.id);
      setIds((was) => (was.join("|") === now.join("|") ? was : now));
    };
    read();
    const mo = new MutationObserver(read); mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [tab, box, active]);
  return ids;
}

export function CaseTabSections({ tab, active = true, children }: { tab: CaseTabKey; active?: boolean; children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const ids = usePresentSections(tab, box, active);
  const [current, setCurrent] = React.useState<string | null>(null);
  const picked = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!active || ids.length < 2) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = spyLine(), atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const tops = ids.map((id) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }));
      // A link just picked stays marked while the page's end holds its section lower than the line (the last short one).
      if (picked.current && atEnd) { setCurrent(picked.current); return; }
      picked.current = null;
      setCurrent(currentSection(tops, line, atEnd && tops.some((t) => t.top <= line)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); on();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [ids, active]);
  const list = ids.length >= 2 ? TAB_SECTIONS[tab].filter((s) => ids.includes(s.id)) : [];
  const go = (id: string) => () => { picked.current = id; setCurrent(id); requestAnimationFrame(() => { const el = document.getElementById(id); if (el) focusTarget(el); }); };
  return (
    // From 1280 px only: at 1024 px the list's 15rem left the Documents panel ~490 px, too narrow for its two-column lines
    // (check_csd5_preview_browser: a file's name drawn 0 px wide).
    <div className={cn(list.length ? "xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-8" : "")} data-case-tab-sections={tab}>
      {list.length ? (
        <nav aria-label="On this tab" className="hidden xl:block" data-on-this-tab>
          {/* Below the header and the open-items row when it sticks (--ws-top, workspace.tsx; as frame.tsx's left menu). */}
          <div className="sticky top-[calc(var(--ws-top,var(--header-h,3.5rem))+1rem)]">
            <p className="mb-2 px-3 text-xs font-semibold text-text-muted" aria-hidden>On this tab</p>
            <ul className="flex flex-col border-l border-border">
              {list.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={go(s.id)} aria-current={current === s.id ? "location" : undefined} data-on-this-tab-link={s.id}
                    className={cn("-ml-px flex min-h-8 items-center border-l-2 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40",
                      current === s.id ? "border-primary font-semibold text-text-link" : "border-transparent text-text-muted hover:text-text")}>{s.label}</a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      ) : null}
      <div ref={box} className="min-w-0 space-y-5">{children}</div>
    </div>
  );
}

/** One tab's panels on the case page: drawn once the tab is first opened, then kept while another tab shows (hidden), so it
 *  keeps what was opened and typed in it (§11.3 "its own scroll and filters kept when you come back"). */
export function CaseTab({ tab, current, seen, children }: { tab: CaseTabKey; current: CaseTabKey; seen: ReadonlySet<CaseTabKey>; children: React.ReactNode }) {
  const on = tab === current;
  if (!on && !seen.has(tab)) return null;
  return <div hidden={!on} data-case-tab-panel={tab}><CaseTabSections tab={tab} active={on}>{children}</CaseTabSections></div>;
}
