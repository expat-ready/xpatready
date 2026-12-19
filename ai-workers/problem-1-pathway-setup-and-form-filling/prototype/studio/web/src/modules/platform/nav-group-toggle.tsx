// UI-3a (UI-SHELL-POLISH concept §2.1 "Collapsible groups", §8 row UI-3): a side-menu group's header as a button that opens
// and closes the group (aria-expanded, aria-controls; Enter and Space as any button), with its chevron; the choice is kept
// in this browser (localStorage, user-menu-groups.ts NAV_OPEN_KEY) and the group of the current page always stays open.
import * as React from "react";
import { FoldArrow } from "@/components/fold-out";   // BK-2: the one fold-out arrow (right closed, down open)
import { cn } from "@/lib/utils";
import { groupOpen, NAV_OPEN_KEY, readOpen, toggled } from "./user-menu-groups";

const read = () => { try { return readOpen(window.localStorage.getItem(NAV_OPEN_KEY)); } catch { return {}; } };

/** The open groups (current: the group of the page shown) and the way to open or close one. */
export function useNavOpen(current: string | null) {
  const [stored, setStored] = React.useState<Record<string, boolean>>(read);
  // Another window of this browser opened or closed a group: follow it.
  React.useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === NAV_OPEN_KEY) setStored(readOpen(e.newValue)); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  const set = React.useCallback((group: string, open: boolean) => setStored((s) => {
    const next = toggled(s, group, open);
    try { window.localStorage.setItem(NAV_OPEN_KEY, JSON.stringify(next)); } catch { /* private mode: kept for this page only */ }
    return next;
  }), []);
  return { isOpen: (group: string) => groupOpen(group, stored, current), set };
}

/** The group's header: its name (14 px / 600 in the heading font; blue with a dot when it holds the current page) and a
 *  chevron; `controls` is the id of the group's list. The current page's group cannot close (its button says so). */
export function NavGroupToggle({ label, open, current, controls, onToggle, chevronOnly = false }: { label: string; open: boolean; current: boolean; controls: string; onToggle: (open: boolean) => void;
  /** The group's name is drawn beside it (Work's link to Home): the button is the chevron alone, named "<group> entries". */ chevronOnly?: boolean }) {
  if (chevronOnly) return (
    <button type="button" aria-expanded={open} aria-controls={controls} aria-label={`${label} entries`} aria-disabled={current && open ? true : undefined} title={current && open ? `${label}: the page you are on is in this group` : undefined}
      onClick={() => { if (!(current && open)) onToggle(!open); }} data-nav-group-toggle={open ? "open" : "closed"}
      className="ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-muted outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <FoldArrow open={open} className="size-4" />
    </button>
  );
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} aria-disabled={current && open ? true : undefined} title={current && open ? `${label}: the page you are on is in this group` : undefined}
      onClick={() => { if (!(current && open)) onToggle(!open); }} data-nav-group-toggle={open ? "open" : "closed"} data-nav-group-head={current ? "current" : ""}
      className={cn("flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left font-heading text-sm font-semibold outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50",
        current ? "text-text-link before:size-1.5 before:shrink-0 before:rounded-full before:bg-primary before:content-['']" : "text-text")}>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <FoldArrow open={open} className="size-4 text-text-muted" />
    </button>
  );
}
