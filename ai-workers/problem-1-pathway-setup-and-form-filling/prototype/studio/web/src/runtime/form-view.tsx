// B170d-1 (AG-7-109, P-955 "View form first"; P-466; P-464..P-476: fail closed, say why): "View form" on a form copy's
// line under Prepare application. The copy's pages as our XFA engine draws them (GET /api/runtime/form-copies/:id/view,
// api/src/form-view.ts), one at a time, "Page 1 of N" with Previous and Next. Read-only: no typing, no Validate, Download
// unchanged. The page is static HTML with its own policy (default-src 'none'); its frame runs no script and cannot
// navigate (sandbox=""). A form the engine cannot open says why, in the engine's words; never a blank panel. While the
// engine's viewForm switch is off, GET /api/runtime/form-view answers { on: false } and no "View form" is offered (today's page).
import * as React from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button, Notice } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { FoldArrow } from "@/components/fold-out";

type Page = { status: "page"; page: number; pages: number; widthPt: number; heightPt: number; html: string } | { status: "no_page"; page: number; pages: number } | { status: "not_available"; code: string; reason: string };

/** Whether "View form" is offered: asked once per page load; hidden while asking, when off ({ on: false }) or on a failure. */
export function useViewFormOn(): boolean {
  const q = useQuery({ queryKey: ["form-view-on"], queryFn: async () => { try { return !!(await api<{ on?: boolean }>("/runtime/form-view")).on; } catch (e) { if (e instanceof ApiError) return false; throw e; } }, staleTime: Infinity, gcTime: Infinity, retry: 0 });
  return q.data === true;
}

/** The "View form" toggle on a copy's line: it opens the panel below, so it shows the app's one fold-out arrow (BK-2).
 *  Its name starts with the words it shows ("View form, the copy of …"), WCAG 2.5.3 label in name (merge batch #6053, C9.2 axe). */
export const ViewFormButton = React.forwardRef<HTMLButtonElement, { open: boolean; controls: string; label: string; onToggle: () => void }>(({ open, controls, label, onToggle }, ref) => (
  <Button ref={ref} size="sm" variant="ghost" aria-expanded={open} aria-controls={controls} aria-label={`${open ? "Close view" : "View form"}, ${label}`} onClick={onToggle} data-view-form-button>
    <FoldArrow open={open} />{open ? "Close view" : "View form"}
  </Button>
));
ViewFormButton.displayName = "ViewFormButton";

/** The engine's reason without its own lead-in ("the engine cannot read this form yet: "), said once (review nit 3). */
const engineWords = (reason: string) => reason.replace(/^the engine cannot read this form yet:\s*/i, "");
/** 1 CSS pt = 4/3 CSS px: the frame is the page's own size, so the whole page scrolls with the panel, never inside it. */
const px = (pt: number) => Math.ceil((pt * 4) / 3);

type Drawn = Extract<Page, { status: "page" }>;
/** Fresh review nit 2: answers that say the engine had a passing trouble (time limit, no process, no answer, cancelled),
 *  not that the form cannot be drawn: never kept, and shown with "Try again". */
const SHORT_LIVED = new Set(["TIME_LIMIT", "NO_PROCESS", "NO_ANSWER", "ABORTED"]);
/** Review round 2 nit 9: the secondary button greyed at an end, as the default button is when aria-disabled. */
const AT_END = "aria-disabled:bg-surface aria-disabled:hover:bg-surface aria-disabled:text-text-muted aria-disabled:shadow-none aria-disabled:cursor-default";

/** The copy's pages, one at a time, read-only. `label` names the copy ("Copy of 8 Dec, 10:12"). Review Important 1:
 *  Previous and Next stay on screen while a page loads and are never `disabled` (a disabled button drops the keyboard
 *  focus to the page): at an end they say so (aria-disabled) and do nothing. Review Important 2: the drawn page sits in a
 *  scroll box that takes the keyboard focus (Tab, then the arrow keys or Page Down), its frame the page's own size.
 *  Review round 2 Important 8: the last page drawn and the bar stay when a page cannot be drawn (busy, timed out, or any
 *  failure): the reason shows above it with "Try again", and Next or Previous to that page asks again. Breaker round 2:
 *  a page that is no longer wanted (Close, or another page asked) is cancelled; each page opens at its top. */
export function FormView({ id, copyId, label, onClose }: { id: string; copyId: string; label: string; onClose: () => void }) {
  const [page, setPage] = React.useState(1);
  const [from, setFrom] = React.useState(1); // the page on screen when another was asked for
  const qc = useQueryClient();
  const heading = React.useRef<HTMLHeadingElement>(null), box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, []);
  const path = `/runtime/form-copies/${copyId}/view?page=${page}`;
  const q = useQuery<Page>({ queryKey: ["runtime", "form-view", copyId, page], queryFn: ({ signal }) => api<Page>(path, { signal }), staleTime: (x) => (x.state.data?.status === "not_available" && SHORT_LIVED.has(x.state.data.code) ? 0 : Infinity), retry: 0, placeholderData: keepPreviousData });
  const d = q.isError ? undefined : q.data;
  // The page asked for when drawn (or, while it loads, the one before it: keepPreviousData); when it failed, the page
  // that was on screen, from the cache.
  const before = qc.getQueryData<Page>(["runtime", "form-view", copyId, from]);
  const drawn: Drawn | null = d?.status === "page" ? d : before?.status === "page" ? before : null;
  React.useEffect(() => { box.current?.scrollTo({ top: 0, left: 0 }); }, [drawn?.page]);
  const pages = drawn?.pages ?? (d?.status === "no_page" ? d.pages : null);
  const loading = q.isFetching;
  const shown = drawn?.page ?? page;
  // A page asked for that could not be drawn, while another is on screen: said above it, with a way to ask again.
  const failed = drawn && page !== drawn.page && !loading ? (q.isError ? (q.error as Error).message : d?.status === "not_available" ? engineWords(d.reason) : null) : null;
  // Breaker round 3 (R3-1): "Try again" leaves the screen while the page is asked again, so the focus first moves to what
  // stays: the drawn page's box, or else the heading (never dropped to the page's body).
  const again = () => { (box.current ?? heading.current)?.focus(); void q.refetch(); };
  const go = (to: number) => { if (!pages || loading || to < 1 || to > pages) return; if (to === page) again(); else { setFrom(shown); setPage(to); } };
  const atStart = shown <= 1, atEnd = !!pages && shown >= pages;
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="space-y-2 rounded-lg border border-border bg-surface px-3 py-2" data-form-view={copyId} data-view-state={q.isLoading ? "loading" : failed ? "page_failed" : q.isError ? "error" : drawn ? "page" : d?.status}>
      <div className="flex flex-wrap items-center gap-2">
        <h4 id={`${id}-h`} ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">
          {label}{pages ? <span className="font-normal text-text-muted"> · <span data-view-page aria-live="polite">Page {shown} of {pages}</span></span> : null}
        </h4>
        {loading && !q.isLoading ? <span className="text-xs text-text-muted" data-view-loading>Drawing page {page}…</span> : null}
        <span className="flex-1" />
        {pages && pages > 1 ? <>
          <Button size="sm" variant="secondary" className={AT_END} aria-disabled={atStart || loading} onClick={() => go(shown - 1)} aria-label={atStart ? "Previous page (this is the first page)" : `Previous page (page ${shown - 1} of ${pages})`} data-view-prev>Previous</Button>
          <Button size="sm" variant="secondary" className={AT_END} aria-disabled={atEnd || loading} onClick={() => go(shown + 1)} aria-label={atEnd ? "Next page (this is the last page)" : `Next page (page ${shown + 1} of ${pages})`} data-view-next>Next</Button>
        </> : null}
        <Button size="sm" variant="ghost" onClick={onClose} aria-label={`Close the view of ${label}`}><X aria-hidden />Close</Button>
      </div>
      {failed ? <div role="alert" data-view-failed><Notice tone="warn" title={`Page ${page} could not be drawn`}>
          <p className="[overflow-wrap:anywhere]">{failed}</p>
          <Button size="sm" variant="secondary" className="mt-1.5" onClick={again} data-view-retry>Try again</Button>
        </Notice></div> : null}
      {drawn ? <p className="text-xs text-text-muted">Read-only: the form as our form engine draws it from this copy. Nothing here changes the copy; to file it or validate it in Adobe, download it. Adobe draws the barcodes.</p> : null}
      {drawn ? (
          <div ref={box} role="region" tabIndex={0} aria-label={`${label}, page ${drawn.page} of ${drawn.pages}, drawn read-only: scroll with the arrow keys or Page Down`} className="max-h-[75vh] overflow-auto rounded border border-border bg-text-muted dark:bg-border-strong outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-view-scroll>
            <iframe title={`${label}, page ${drawn.page} of ${drawn.pages} (read-only)`} sandbox="" srcDoc={drawn.html} tabIndex={-1} scrolling="no" style={{ width: px(drawn.widthPt), height: px(drawn.heightPt) }} className="mx-auto block border-0 bg-white" data-view-frame />
          </div>)
        : q.isLoading ? <div aria-busy="true" aria-live="polite" className="space-y-1"><span className="text-sm text-text-muted">Drawing page {page}…</span><Skeleton className="h-64 w-full" /></div>
        : q.isError ? <Notice tone="danger" title="The form could not be shown"><p>{(q.error as Error).message}</p><Button size="sm" variant="secondary" className="mt-1.5" onClick={again} data-view-retry>Try again</Button></Notice>
        : d?.status === "not_available" && SHORT_LIVED.has(d.code) ? <div data-view-why={d.code}><Notice tone="warn" title={`Page ${page} could not be drawn this time`}>
            <p className="[overflow-wrap:anywhere]">{engineWords(d.reason)}</p>
            <Button size="sm" variant="secondary" className="mt-1.5" onClick={again} data-view-retry>Try again</Button>
          </Notice></div>
        : d?.status === "not_available" ? <div data-view-why={d.code}><Notice tone="warn" title="This form cannot be shown here">
            <p>Our form engine cannot open this form yet, so it is not drawn here. Download the copy to read it in Adobe.</p>
            <p className="mt-1 text-xs text-text-muted [overflow-wrap:anywhere]" data-view-reason>Why, in the engine's own words: {engineWords(d.reason)}</p>
          </Notice></div>
        : d?.status === "no_page" ? <Notice tone="warn" title="No such page">{`This copy has ${d.pages} page${d.pages === 1 ? "" : "s"}.`}</Notice>
        : <Notice tone="danger" title="The form could not be shown">The server's answer could not be read.</Notice>}
    </section>
  );
}
