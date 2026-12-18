// CL-C (bug cluster C, the Shell frame; QA-1427, GOV.UK "Skip link", WCAG 2.4.1): "Skip to main content", the first thing
// Tab reaches on every frame, so a keyboard person passes the logo and the side menu (about 25 stops) in one press. Always
// `fixed`, moved above the viewport until it has focus; on focus it slides to the header's top-left corner (one position
// rule, never `sr-only` against `fixed`: fresh review Nit 3). Screen readers read it in place like any link. Pressing it moves focus to the page's <main>
// (which takes tabIndex -1 for that), not only the scroll position, so the next Tab is inside the page.
// The frame renders <SkipLink /> first in its root and gives its <main> `id={MAIN_ID} tabIndex={-1}` and `scroll-mt-14`: the wiring is in the CL-C PR body.
import * as React from "react";

/** The id the frame's <main> carries, the skip link's target. */
export const MAIN_ID = "main-content";
export const SKIP_WORDS = "Skip to main content";

export function SkipLink({ target = MAIN_ID }: { target?: string }) {
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(target);
    if (!el) return;   // no target on this page: the plain fragment link stands
    e.preventDefault();
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus();   // the browser scrolls it in; <main>'s scroll-mt-14 keeps its top clear of the 56 px sticky header (review Nit 2)
  };
  return (
    <a href={`#${target}`} onClick={onClick} data-skip-link
      className="fixed left-2 top-2 z-50 inline-flex min-h-11 -translate-y-[200%] items-center rounded-lg bg-surface-raised px-4 text-sm font-semibold text-text-link underline shadow-lg outline-none focus:translate-y-0 focus:ring-[3px] focus:ring-primary/40">
      {SKIP_WORDS}
    </a>
  );
}
