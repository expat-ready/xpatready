// PF-114 part 2 (R1.114; concept-part2 BR-7 to BR-9; SA-12-23): the platform banner on every signed-in firm page.
// Two parts (challenge m6): BannerBar draws one banner from props and reads nothing (our console's preview uses it too);
// PlatformBanner reads GET /api/platform/banner with the firm staff token (part 1, any signed-in staff member) and draws
// nothing without one. Both messages, English then French (lang="fr"), as React text: a web address stays text, never a
// link (SA-12-23 "No link"). Warning is an icon and a word as well as the warn colour. It is read on load, every 5 minutes
// (Sample, question 1), when the tab comes back and on every page the person opens (so End now is gone from the next
// page: review I1); at the banner's end it reads again, so the server's clock decides
// whether it still shows, never the browser's (challenge M3). A failed read shows nothing. Dismiss hides it at once and
// is kept on the server per person (it holds on every device); a refused dismissal brings it back, in words.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { staffApi, StaffApiError, useStaffToken } from "./session";

export const FirmBanner = z.object({ id: z.string(), messageEn: z.string(), messageFr: z.string(), severity: z.enum(["info", "warning"]), dismissible: z.boolean(), endAt: z.string() });
export type FirmBanner = z.infer<typeof FirmBanner>;
export const FirmBannerAnswer = z.object({ banner: FirmBanner.nullable() });
/** Sample (question 1): how often an open page asks again. */
export const BANNER_READ_MS = 5 * 60_000;
export const DISMISS_FAILED = "Could not dismiss just now. Try again.";

/** One banner as firms see it. `onDismiss` absent → no button (a non-dismissible banner, or the console's preview). */
export function BannerBar({ banner, onDismiss, busy, error, preview }: { banner: Pick<FirmBanner, "messageEn" | "messageFr" | "severity" | "dismissible">; onDismiss?: () => void; busy?: boolean; error?: string | null; preview?: boolean }) {
  const warn = banner.severity === "warning";
  return (
    <div role={preview ? undefined : "status"} className={cn("mb-4 flex flex-col gap-3 rounded-lg border border-border border-l-4 bg-surface-raised px-4 py-3 sm:flex-row sm:items-start sm:justify-between", warn ? "border-l-warn" : "border-l-primary")}
      data-platform-banner={banner.severity}>
      <div className="flex min-w-0 gap-3 text-sm">
        <span aria-hidden="true" className={cn("mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-bold", warn ? "bg-warn/15 text-text-warn" : "bg-primary/10 text-text-link")} data-platform-banner-icon>{warn ? "▲" : "i"}</span>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {warn ? <span className="sr-only">Warning: </span> : null}
          <p className="font-medium text-text" lang="en" data-platform-banner-en>{banner.messageEn}</p>
          <p className="mt-0.5 text-text-muted" lang="fr" data-platform-banner-fr>{banner.messageFr}</p>
          {error ? <p role="alert" className="mt-1 text-text-danger" data-platform-banner-error>{error}</p> : null}
        </div>
      </div>
      {onDismiss && banner.dismissible ? <Button variant="outline" size="sm" className="shrink-0 self-start max-sm:min-h-11" aria-label="Dismiss this notice" busy={busy} onClick={onDismiss} data-platform-banner-dismiss>Dismiss</Button> : null}
    </div>
  );
}

/** Focus after Dismiss (challenge m7): the frame's <main>, made focusable once; never left on <body>. */
function focusMain() {
  const main = document.querySelector("main");
  if (!main) return;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  (main as HTMLElement).focus({ preventScroll: true });
}

/** The banner in a signed-in firm frame (PF-6's, Sales, Cases and Clients: question 0). */
export function PlatformBanner() {
  const token = useStaffToken(), qc = useQueryClient(), path = useLocation().pathname;
  const key = React.useMemo(() => ["pf", "platform-banner", token] as const, [token]);
  const q = useQuery({ queryKey: key, enabled: !!token, retry: false, staleTime: 0, refetchOnMount: "always", refetchInterval: BANNER_READ_MS, refetchOnWindowFocus: true,
    queryFn: async () => FirmBannerAnswer.parse(await staffApi("/platform/banner")).banner });
  const b = q.data ?? null;
  // A frame kept across pages (Cases, Clients) reads again on each page too (review I1).
  const first = React.useRef(true);
  React.useEffect(() => { if (first.current) { first.current = false; return; } void qc.invalidateQueries({ queryKey: key }); }, [path]);   // eslint-disable-line react-hooks/exhaustive-deps -- on a page change only
  // The error belongs to the banner it was said about, so a new banner never carries an old one's words.
  const [hidden, setHidden] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false), [failed, setFailed] = React.useState<string | null>(null);
  // At its end, ask the server again (a timer that only reads; capped so a far end never overflows setTimeout).
  React.useEffect(() => {
    if (!b) return;
    const wait = Math.min(Math.max(Date.parse(b.endAt) - Date.now(), 0) + 1000, 2 ** 31 - 1);
    const t = setTimeout(() => void qc.invalidateQueries({ queryKey: key }), wait);
    return () => clearTimeout(t);
  }, [b?.id, b?.endAt, key, qc]);   // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the banner shown
  if (!token || !b || hidden === b.id) return null;
  const dismiss = async () => {
    if (busy) return;
    setHidden(b.id); setFailed(null); setBusy(true); focusMain();
    try { await staffApi(`/platform/banner/${encodeURIComponent(b.id)}/dismiss`, { method: "POST" }); qc.setQueryData(key, null); }
    catch (x) {
      const code = x instanceof StaffApiError ? x.problem.code : undefined;
      if (code === "BANNER_NOT_FOUND") { qc.setQueryData(key, null); return; }   // it ended meanwhile: stays gone
      setHidden(null);
      if (code === "BANNER_NOT_DISMISSIBLE") { qc.setQueryData(key, { ...b, dismissible: false }); return; }   // made non-dismissible meanwhile: back, no button
      setFailed(b.id);
    }
    finally { setBusy(false); }
  };
  return <BannerBar banner={b} onDismiss={() => void dismiss()} busy={busy} error={failed === b.id ? DISMISS_FAILED : null} />;
}
