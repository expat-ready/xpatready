// UI-4b (UI-SHELL-POLISH concept §2.1 "Phone", §2.2 "Phone", §8 row UI-4, §13 G10; P-1079): below 768 px the staff menu is a
// drawer. A 44 px menu button in the header opens it; while it is open the same button reads "Close menu" with an ×
// (Material's modal drawer has no visible close of its own; ours is the button the person just pressed). The drawer is
// 300 px wide (at most 85% of the screen), under the 56 px header, which stays usable; a scrim covers the page. Escape,
// a tap on the scrim, the button and any move to another page close it, and focus goes back to the button (WCAG 2.4.3).
// While it is open the page behind it is inert, so Tab moves only through the header and the drawer.
import * as React from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTabActive } from "@/components/workspace";

/** The words of the menu button, open and closed (the test reads them). */
export const MENU_WORDS = { open: "Open menu", close: "Close menu" } as const;

/** The drawer's state, shared by its button (in the header) and the drawer itself. */
export function useMenuDrawer() {
  const [open, setOpen] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  // The drawer starts under the header wherever the header is when it opens (the Sample band, when shown, sits above it; the
  // page does not scroll while the drawer is open), so the header and its Close menu are never covered.
  const [below, setBelow] = React.useState(56);
  const measure = React.useCallback(() => {
    const header = button.current?.closest("header");
    if (header) setBelow(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
  }, []);
  const show = React.useCallback(() => { measure(); setOpen(true); }, [measure]);
  const close = React.useCallback((focusBack = true) => { setOpen(false); if (focusBack) requestAnimationFrame(() => button.current?.focus()); }, []);
  // A move to another page (Back in the browser, a link) closes it; focus then stays with the new page. A replace that keeps
  // the page (a list settling its own address an instant after it loads) is not a move: closing then undid a tap on "Open
  // menu" made in that instant (H7). A link in the drawer closes it itself (MenuDrawer), the current page's link too, which
  // the router makes a replace.
  const { key, pathname } = useLocation();
  const how = useNavigationType();
  const first = React.useRef(true), lastPath = React.useRef(pathname);
  React.useEffect(() => {
    const moved = how !== "REPLACE" || pathname !== lastPath.current;
    lastPath.current = pathname;
    if (first.current) { first.current = false; return; }
    if (moved) setOpen(false);
  }, [key, how, pathname]);
  // UI-3a break report M1: a tab hidden with its drawer open (a user-menu entry opens a new workspace tab) draws no drawer,
  // so a hidden tab never keeps the page's scroll lock or makes the shown tab inert. The drawer counts as open only while
  // its tab is shown (`open` below), rather than being closed when the tab hides: the workspace can mark the tab hidden for
  // an instant while it sets up after a page loads, and closing then undid a tap on "Open menu" made in that instant. So a
  // person who comes back to the tab finds the drawer as they left it, as dialogs and side panels do under PF-31 (the
  // drawer is a dialog), not as the dropdown menus do (they close).
  const shown = useTabActive();
  // Wider than a phone (the side column is back): the drawer is never left open behind it.
  const drawn = open && shown;
  React.useEffect(() => {
    if (!drawn) return;
    // Focus, if it was in the drawer or on its button (both gone now), goes to the header's first link, the home link
    // (WCAG 2.4.3; break report B4 on a00252d368).
    const wide = window.matchMedia("(min-width: 768px)");
    const on = () => {
      if (!wide.matches) return;
      const header = button.current?.closest("header");
      const lost = !document.activeElement || document.activeElement === document.body || document.activeElement === button.current || !!document.activeElement.closest("[data-menu-drawer]");
      setOpen(false);
      if (lost) requestAnimationFrame(() => header?.querySelector<HTMLElement>("a[href]")?.focus());
    };
    // The header's height changes with the width (the Sample band wraps): the drawer and scrim follow its bottom while
    // open (break report B3 on a00252d368).
    const onResize = () => measure();
    on(); wide.addEventListener("change", on); window.addEventListener("resize", onResize);
    return () => { wide.removeEventListener("change", on); window.removeEventListener("resize", onResize); };
  }, [drawn, measure]);
  return { open: drawn, show, below, close, button, id: `menu-drawer${id.replace(/:/g, "")}` };
}
export type MenuDrawerState = ReturnType<typeof useMenuDrawer>;

/** The header's menu button: shown below 768 px only. */
export function MenuButton({ drawer }: { drawer: MenuDrawerState }) {
  const { open, show, close, button, id } = drawer;
  const words = open ? MENU_WORDS.close : MENU_WORDS.open;
  return (
    <button ref={button} type="button" aria-expanded={open} aria-controls={id} aria-label={words} title={words} data-menu-button={open ? "close" : "open"}
      onClick={() => (open ? close() : show())}
      className="-ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-text outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 md:hidden">
      {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
    </button>
  );
}

/** The drawer: the firm (`top`: its mark and full name), then `children` (Search, then the same menu as the side column). */
export function MenuDrawer({ drawer, top, children, label = "Menu" }: { drawer: MenuDrawerState; top?: React.ReactNode; children: React.ReactNode; label?: string }) {
  const { open, close, id, below } = drawer;
  const panel = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    // Focus moves into the drawer, onto its first control; Escape anywhere closes it and focus goes back to the button.
    panel.current?.querySelector<HTMLElement>("a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex='-1'])")?.focus();
    // A panel opened from the drawer (Help) takes its own Escape: the drawer stays.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role='dialog'][data-state='open'], [role='alertdialog'][data-state='open']")) { e.preventDefault(); close(); } };
    document.addEventListener("keydown", onKey);
    // A plain click on a link in the header (the home logo, a bell entry) closes it too, the page already shown included,
    // which the router makes a same-page replace (review N2 on b6943ef2c5). Ctrl/Cmd and middle clicks never reach here.
    const onHeaderLink = (e: MouseEvent) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && (e.target as Element | null)?.closest?.("header a[href]")) close(false); };
    document.addEventListener("click", onHeaderLink);
    // The page behind does not scroll or take focus while the drawer is open.
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden";
    const behind = [...document.querySelectorAll<HTMLElement>("[data-drawer-inert]")];
    behind.forEach((el) => { el.inert = true; });
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onHeaderLink); root.style.overflow = was; behind.forEach((el) => { el.inert = false; }); };
  }, [open, close]);
  if (!open) return null;
  return (
    <div className="md:hidden" data-menu-drawer-root>
      <div aria-hidden className="fixed inset-x-0 bottom-0 z-40 bg-black/25" style={{ top: below }} onClick={() => close()} data-menu-scrim />
      <div ref={panel} id={id} role="dialog" aria-label={label} data-menu-drawer style={{ top: below }}
        // A plain click on any link in it (a menu entry) closes it; Ctrl/Cmd or middle click opens a tab and leaves it open.
        onClick={(e) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && (e.target as HTMLElement).closest("a[href]")) close(false); }}
        className={cn("fixed bottom-0 left-0 z-40 flex w-[300px] max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-surface-raised px-3 pt-4 pb-6 shadow-xl")}>
        {top ? <div className="mb-3 border-b border-border px-1 pb-3" data-menu-drawer-top>{top}</div> : null}
        {children}
      </div>
    </div>
  );
}
