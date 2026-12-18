// UI-10 (concept UI-SHELL-POLISH §11.4, P-1063; mockup design/mockups/tabs-1440.png): a record tab's own menu, opened by a
// right-click (a long press on a phone), Shift+F10 or the Menu key on the focused tab. Close, Close others, Close to the
// right, Close all, Pin tab (Unpin tab), Copy link. A raised surface (level 3, §11.2), the APG menu pattern: focus moves
// into it, Up/Down/Home/End move, Escape or a click outside closes it and focus goes back to the tab.
import * as React from "react";
import { createPortal } from "react-dom";

export type TabMenuItem = { key: string; label: string; hint?: string; disabled?: boolean; run: () => void; rule?: boolean };

export function TabMenu({ at, items, label, onClose }: { at: { x: number; y: number }; items: TabMenuItem[]; label: string; onClose: (refocus: boolean) => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState(at);
  // Kept inside the window (the 390 px phone too): moved left or up when it would leave it.
  React.useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8)), y = Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8));
    setPos({ x, y });
    el.querySelector<HTMLButtonElement>("[role=menuitem]:not([disabled])")?.focus();
  }, [at.x, at.y]);
  React.useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) onClose(false); };
    const blur = () => onClose(false);
    document.addEventListener("pointerdown", away, true); window.addEventListener("blur", blur); window.addEventListener("resize", blur);
    return () => { document.removeEventListener("pointerdown", away, true); window.removeEventListener("blur", blur); window.removeEventListener("resize", blur); };
  }, [onClose]);
  const onKey = (e: React.KeyboardEvent) => {
    const all = [...(box.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not([disabled])") ?? [])], i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(true); return; }
    const n = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (n === null || !all.length) return;
    e.preventDefault(); all[(n + all.length) % all.length].focus();
  };
  return createPortal(
    <div ref={box} role="menu" aria-label={label} data-ws-tab-menu onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.x, top: pos.y }} className="fixed z-50 min-w-56 rounded-lg border border-border bg-surface-raised p-1 text-sm text-text shadow-lg">
      {items.map((it) => (
        <React.Fragment key={it.key}>
          {it.rule ? <div role="separator" className="my-1 h-px bg-border" /> : null}
          <button type="button" role="menuitem" disabled={it.disabled} data-ws-menu-item={it.key}
            onClick={() => { onClose(it.key === "pin" || it.key === "copy"); it.run(); }}
            className="flex min-h-8 w-full items-center justify-between gap-6 rounded px-2.5 text-left outline-none hover:bg-text/5 focus-visible:bg-text/5 focus-visible:ring-2 focus-visible:ring-ring/50 disabled:text-text-muted disabled:hover:bg-transparent">
            <span>{it.label}</span>{it.hint ? <span className="text-xs text-text-muted">{it.hint}</span> : null}
          </button>
        </React.Fragment>
      ))}
    </div>, document.body);
}
