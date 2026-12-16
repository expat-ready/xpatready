// IR-2a (Lead 44 on #5580; second track, investor-ready audit #5503 §2 finding 3): one "Sample data" ribbon per page in
// place of a "(Sample)" suffix the screens add to each value (AGENTS rule 4, P-170: values stay Sample and are labelled).
// Mounted once at the root (main.tsx), so every firm, client and configuration page shows it exactly once. Names held in
// the sample files still carry their own "(Sample)" until IR-2b renames them.
// IR-1c (founder via the desk, 16 Dec 06:12 IST: "I don't want demo data banner"; Lead 4): while recording mode is on
// (IR-1, `useRecording`) the ribbon is not drawn and its RIBBON_VAR is cleared, so no empty gap is left above the header.
// Display only: the data stays Sample and flagged (AGENTS rule 4); with recording off nothing changes.
import { useEffect, useRef } from "react";
import { useRecording } from "../lib/demo-chrome";
import { RIBBON_VAR, SAMPLE_RIBBON } from "./sample-ribbon-words";

export function SampleRibbon() {
  const box = useRef<HTMLDivElement>(null);
  const recording = useRecording();
  useEffect(() => {
    const el = box.current, root = document.documentElement;
    if (recording || !el) { root.style.removeProperty(RIBBON_VAR); return; }
    const set = () => root.style.setProperty(RIBBON_VAR, `${Math.max(0, el.offsetHeight - window.scrollY)}px`);
    set();
    const seen = new ResizeObserver(set); seen.observe(el);
    window.addEventListener("scroll", set, { passive: true });
    return () => { seen.disconnect(); window.removeEventListener("scroll", set); root.style.removeProperty(RIBBON_VAR); };
  }, [recording]);
  if (recording) return null;
  return (
    <div ref={box} role="note" aria-label="Sample data" data-sample-ribbon className="border-b border-warn/40 bg-warn/15 px-4 py-1 text-center text-xs text-text-warn print:hidden">
      <strong className="font-semibold">Sample data</strong>
      <span> · {SAMPLE_RIBBON}</span>
    </div>
  );
}
