// QA-1291 (EXPERIENCE §2.10, a double click is safe): a link opens once on a double click. The first click starts the
// move; while the next page's code loads the old page stays, and the second click (event.detail 2) used to land on whatever
// link was then under the pointer (Home's "Leads" double-clicked ended on Tasks). A click that is the second, third … of a
// quick run, on a link or anything inside one, is dropped before React or the browser acts on it, on every page. Single
// clicks, keyboard Enter (detail 0) and a double click on a button, a field or plain text are untouched.

/** The click is a repeat (the 2nd+ click of a quick run) on an element inside a link with an address. */
export function isRepeatLinkClick(detail: number, target: { closest?: (sel: string) => unknown } | null): boolean {
  return detail > 1 && !!target && typeof target.closest === "function" && !!target.closest("a[href]");
}

/** Installs the guard once, in the capture phase on the document, before React's own listener on the root. It is installed
 *  before the app mounts, so it is the document's first click listener and stopImmediatePropagation also keeps the
 *  workspace's own capture listener (components/workspace.tsx, which opens a menu link as a tab) from acting on a repeat. */
export function guardRepeatLinkClicks(doc: Pick<Document, "addEventListener">): void {
  doc.addEventListener("click", (e: MouseEvent) => {
    if (!isRepeatLinkClick(e.detail, e.target as Element | null)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
