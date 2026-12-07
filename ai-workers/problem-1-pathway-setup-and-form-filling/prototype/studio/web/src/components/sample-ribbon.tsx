// IR-2a (Lead 44 on #5580; second track, investor-ready audit #5503 §2 finding 3): one "Sample data" ribbon per page in
// place of a "(Sample)" suffix the screens add to each value (AGENTS rule 4, P-170: values stay Sample and are labelled).
// Mounted once at the root (main.tsx), so every firm, client and configuration page shows it exactly once. Names held in
// the sample files still carry their own "(Sample)" until IR-2b renames them.
import { useEffect, useRef } from "react";

/** The ribbon's words after its "Sample data" label, read by tests/check_ir2a_sample_ribbon_browser.ts. Official values
 *  (IRCC fees, forms, editions) are real and cited where they show, so the words claim only what is made up (review I1).
 *  Plan prices are Sample, not founder-set (AGENTS rule 4, P-170; Lead 46 on #5613): Plan and billing lost its own
 *  "(Sample)" on its price line, so the ribbon names prices. */
export const SAMPLE_RIBBON = "The people, firms, cases and prices here are made up, and nothing is a real application. Official values show their source.";

/** The CSS variable holding how much of the ribbon is on screen now (its height less the page's scroll, never below 0).
 *  Panels pinned under the header use top-[calc(3.5rem+var(--sample-ribbon-h,0px))] (review I2). */
export const RIBBON_VAR = "--sample-ribbon-h";

export function SampleRibbon() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, root = document.documentElement;
    if (!el) return;
    const set = () => root.style.setProperty(RIBBON_VAR, `${Math.max(0, el.offsetHeight - window.scrollY)}px`);
    set();
    const seen = new ResizeObserver(set); seen.observe(el);
    window.addEventListener("scroll", set, { passive: true });
    return () => { seen.disconnect(); window.removeEventListener("scroll", set); root.style.removeProperty(RIBBON_VAR); };
  }, []);
  return (
    <div ref={box} role="note" aria-label="Sample data" data-sample-ribbon className="border-b border-warn/40 bg-warn/15 px-4 py-1 text-center text-xs text-text-warn print:hidden">
      <strong className="font-semibold">Sample data</strong>
      <span> · {SAMPLE_RIBBON}</span>
    </div>
  );
}
