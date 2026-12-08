// PL-1 (G1, "case page under 2 s"): the case page loads its Overview first and each section below it when it is opened.
// A section is opened when it comes near the screen (scrolled to), when the address names a place on the page (#forms,
// an index link, a link inside the page), or once the Overview's own reads have answered (then the rest of the page loads
// behind it, so a person who reads the Overview and then scrolls finds the sections drawn). Until then the section keeps
// its place, its ids and its index stop, and draws a skeleton (role="status", "Loading <section>"), so the sticky index,
// a jump and a screen reader all still find it. Nothing is decided here: each panel still reads the server as before.
import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";

/** The longest the page waits for the Overview's reads before it opens every section anyway (a hung read never hides
 *  the rest of the case). */
export const OPEN_ALL_AFTER_MS = 1500;

/** Whether the sections below the Overview may load: true once `settled` (the Overview's reads answered, or failed), at
 *  once when the address names a place on the page, and at the latest after OPEN_ALL_AFTER_MS. */
export function useOpenSections(settled: boolean, hash: string): boolean {
  const [open, setOpen] = React.useState(() => hash.length > 1);
  // Latched while rendering (React's "adjust state when a prop changes"), not in an effect: once open, it stays open.
  if (!open && (settled || hash.length > 1)) setOpen(true);
  React.useEffect(() => { const t = window.setTimeout(() => setOpen(true), OPEN_ALL_AFTER_MS); return () => window.clearTimeout(t); }, []);
  return open;
}

/** One section's body: drawn once the page opens its sections, or once the person scrolls and it comes within a screen
 *  of the view (a section already in view at first paint waits for the Overview, so it never competes with it); a
 *  skeleton until then. Once drawn it stays drawn. */
export function LazySection({ open, label, height = "h-40", children }: { open: boolean; label: string; height?: string; children: React.ReactNode }) {
  const here = React.useRef<HTMLDivElement>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    if (open || seen || typeof IntersectionObserver === "undefined") return;
    let io: IntersectionObserver | null = null;
    const watch = () => {
      if (io || !here.current) return;
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: "100% 0px" });
      io.observe(here.current);
    };
    window.addEventListener("scroll", watch, { once: true, passive: true });
    return () => { window.removeEventListener("scroll", watch); io?.disconnect(); };
  }, [open, seen]);
  if (open || seen) return <>{children}</>;
  return (
    <div ref={here} role="status" aria-label={`Loading ${label}`} data-case-section-loading={label} className="space-y-2">
      <Skeleton className="h-5 w-48" /><Skeleton className={`${height} w-full`} />
    </div>
  );
}
