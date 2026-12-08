// B170d-1 (AG-7-109, P-955 "View form first"; P-466; P-464..P-476: fail closed, say why): "View form" on a form copy's
// line under Prepare application. The copy's pages as our XFA engine draws them (GET /api/runtime/form-copies/:id/view,
// api/src/form-view.ts), one at a time, "Page 1 of N" with Previous and Next. Read-only: no typing, no Validate, Download
// unchanged. The page is static HTML with its own policy (default-src 'none'); its frame runs no script and cannot
// navigate (sandbox=""). A form the engine cannot open says why, in the engine's words; never a blank panel. While the
// engine's viewForm switch is off, GET /api/runtime/form-view answers 404 and no "View form" is offered (today's page).
import * as React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Eye, X } from "lucide-react";
import { api, ApiError, useApi } from "@/lib/api";
import { Button, Notice } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";

type Page = { status: "page"; page: number; pages: number; widthPt: number; heightPt: number; html: string } | { status: "no_page"; page: number; pages: number } | { status: "not_available"; code: string; reason: string };

/** Whether "View form" is offered: asked once per page load; hidden while asking, on a 404 (switch off) or a failure. */
export function useViewFormOn(): boolean {
  const q = useQuery({ queryKey: ["form-view-on"], queryFn: async () => { try { return !!(await api<{ on?: boolean }>("/runtime/form-view")).on; } catch (e) { if (e instanceof ApiError) return false; throw e; } }, staleTime: Infinity, gcTime: Infinity, retry: 0 });
  return q.data === true;
}

/** The "View form" toggle on a copy's line. */
export const ViewFormButton = React.forwardRef<HTMLButtonElement, { open: boolean; controls: string; label: string; onToggle: () => void }>(({ open, controls, label, onToggle }, ref) => (
  <Button ref={ref} size="sm" variant="ghost" aria-expanded={open} aria-controls={controls} aria-label={`${open ? "Close the view of" : "View"} ${label}`} onClick={onToggle} data-view-form-button>
    <Eye aria-hidden />{open ? "Close view" : "View form"}
  </Button>
));
ViewFormButton.displayName = "ViewFormButton";

/** The engine's reason without its own lead-in ("the engine cannot read this form yet: "), said once (review nit 3). */
const engineWords = (reason: string) => reason.replace(/^the engine cannot read this form yet:\s*/i, "");
/** 1 CSS pt = 4/3 CSS px: the frame is the page's own size, so the whole page scrolls with the panel, never inside it. */
const px = (pt: number) => Math.ceil((pt * 4) / 3);

/** The copy's pages, one at a time, read-only. `label` names the copy ("Copy of 8 Dec, 10:12"). Review Important 1:
 *  Previous and Next stay on screen while a page loads (the last page's answer is kept) and are never `disabled` (a
 *  disabled button drops the keyboard focus to the page): at an end they say so (aria-disabled) and do nothing.
 *  Review Important 2: the drawn page sits in a scroll box that takes the keyboard focus (Tab, then the arrow keys or
 *  Page Down), its frame the page's own size. */
export function FormView({ id, copyId, label, onClose }: { id: string; copyId: string; label: string; onClose: () => void }) {
  const [page, setPage] = React.useState(1);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, []);
  const q = useApi<Page>(["runtime", "form-view", copyId, page], `/runtime/form-copies/${copyId}/view?page=${page}`, { staleTime: Infinity, retry: 0, placeholderData: keepPreviousData });
  const d = q.data;
  const pages = d && d.status !== "not_available" ? d.pages : null;
  const loading = q.isFetching && q.isPlaceholderData;
  const shown = d?.status === "page" ? d.page : page;
  const go = (to: number) => { if (pages && !loading && to >= 1 && to <= pages) setPage(to); };
  const atStart = shown <= 1, atEnd = !!pages && shown >= pages;
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="space-y-2 rounded-lg border border-border bg-surface px-3 py-2" data-form-view={copyId} data-view-state={q.isLoading ? "loading" : q.isError ? "error" : d?.status}>
      <div className="flex flex-wrap items-center gap-2">
        <h4 id={`${id}-h`} ref={heading} tabIndex={-1} className="text-[13px] font-semibold outline-none">
          {label}{pages ? <span className="font-normal text-text-muted"> · <span data-view-page aria-live="polite">Page {shown} of {pages}</span></span> : null}
        </h4>
        {loading ? <span className="text-[12px] text-text-muted" data-view-loading>Drawing page {page}…</span> : null}
        <span className="flex-1" />
        {pages && pages > 1 ? <>
          <Button size="sm" variant="secondary" aria-disabled={atStart || loading} onClick={() => go(shown - 1)} aria-label={atStart ? "Previous page (this is the first page)" : `Previous page (page ${shown - 1} of ${pages})`} data-view-prev>Previous</Button>
          <Button size="sm" variant="secondary" aria-disabled={atEnd || loading} onClick={() => go(shown + 1)} aria-label={atEnd ? "Next page (this is the last page)" : `Next page (page ${shown + 1} of ${pages})`} data-view-next>Next</Button>
        </> : null}
        <Button size="sm" variant="ghost" onClick={onClose} aria-label={`Close the view of ${label}`}><X aria-hidden />Close</Button>
      </div>
      {d?.status === "page" ? <p className="text-[12px] text-text-muted">Read-only: the form as our form engine draws it from this copy. Nothing here changes the copy; to file it or validate it in Adobe, download it. Adobe draws the barcodes.</p> : null}
      {q.isLoading ? <div aria-busy="true" aria-live="polite" className="space-y-1"><span className="text-[13px] text-text-muted">Drawing page {page}…</span><Skeleton className="h-64 w-full" /></div>
        : q.isError ? <Notice tone="danger" title="The form could not be shown">{(q.error as Error).message}</Notice>
        : d?.status === "not_available" ? <div data-view-why={d.code}><Notice tone="warn" title="This form cannot be shown here">
            <p>Our form engine cannot open this form yet, so it is not drawn here. Download the copy to read it in Adobe.</p>
            <p className="mt-1 text-[12px] text-text-muted [overflow-wrap:anywhere]" data-view-reason>Why, in the engine's own words: {engineWords(d.reason)}</p>
          </Notice></div>
        : d?.status === "no_page" ? <Notice tone="warn" title="No such page">{`This copy has ${d.pages} page${d.pages === 1 ? "" : "s"}.`}</Notice>
        : d?.status === "page" ? (
          <div role="region" tabIndex={0} aria-label={`${label}, page ${d.page} of ${d.pages}, drawn read-only: scroll with the arrow keys or Page Down`} className="max-h-[75vh] overflow-auto rounded border border-border bg-[#7a7a7a] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-view-scroll>
            <iframe title={`${label}, page ${d.page} of ${d.pages} (read-only)`} sandbox="" srcDoc={d.html} tabIndex={-1} scrolling="no" style={{ width: px(d.widthPt), height: px(d.heightPt) }} className="mx-auto block border-0 bg-white" data-view-frame />
          </div>)
        : <Notice tone="danger" title="The form could not be shown">The server's answer could not be read.</Notice>}
    </section>
  );
}
