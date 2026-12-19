// IR-6 (BR-6): on load with an address naming a place (#forms-h, #agent-view …), the case page goes there once the panels
// above it have drawn, and stops following as soon as the reader scrolls, types or clicks. UI-9 (UI-SHELL-POLISH §11.3,
// P-1060) replaced IR-6's sticky "On this page" index with the case's tabs (case-tabs.tsx); the jump stays, for a place
// inside a tab. The jump offset is the page's own scroll padding (styles/index.css: --case-jump unset, 4.5rem).
import * as React from "react";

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
