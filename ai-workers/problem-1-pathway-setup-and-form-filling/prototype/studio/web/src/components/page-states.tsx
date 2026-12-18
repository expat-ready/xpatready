// CL-B (bug cluster B; QA-393, QA-1423): one set of whole-page states, in place of each page's own red notice. Every state
// has a heading (WCAG 1.3.1, 2.4.6: one h1 per page, so a page that stops early still has its title), true words in the
// product's voice (never the server's raw title such as "500 Internal Server Error"), and one way on:
//   PageNotFound  an address that names nothing (a 404): what was not found and a way back;
//   PageError     a read that failed: what could not be loaded, plain words and Try again (EXPERIENCE §4: error with the fix);
//   PageNoAccess  a page the person may not open (a 403): whose page it is and where their own work is.
// `pageStateOf` picks the state from a failed read, so a page writes `<PageFailed error=… />` once. A 403 is never offered
// Try again (it could never work; SALES-ROLE breaker m6). Pages keep their own data-* marks (passed through).
import * as React from "react";
import { Link } from "react-router-dom";
import { Button, buttonVariants } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { NO_ACCESS_ASK, NO_ACCESS_TITLE } from "@/components/no-access-words";   // not ui/no-access: it carries the staff contract into the first load (ADOPT-04)
import { useRootTarget } from "@/modules/front-door/target";
import { homePageHref } from "@/modules/front-door/root";

type Level = 1 | 2;
type Way = { to: string; label: string };
type Marks = { [k: `data-${string}`]: string | boolean | undefined };

/** The words when the server gave none of its own, or only a raw status title. */
export const FAILED_WORDS = "Something went wrong on our side. Nothing was changed. Try again in a moment.";
// The whole message is a status or a stock title (fresh review n1: a person's sentence that merely starts "Not found…" is kept).
const RAW_TITLE = /^(\d{3}\b.*|networkerror.*|(internal server error|bad gateway|service unavailable|gateway time-?out|not found|forbidden|failed to fetch|load failed)\.?)$/i;

/** The status of a failed read, from any of the app's error classes (ApiError, StaffApiError, a Problem). */
export const statusOf = (e: unknown): number | null => {
  const x = e as { status?: unknown } | null;
  return typeof x?.status === "number" ? x.status : null;
};

/** The words to show for a failed read: the server's own sentence only when the answer was a 4xx with a sentence meant
 *  for a person; otherwise FAILED_WORDS. Never a raw title, a status code, a 5xx message, or the message of an error with
 *  no status (a parse error's JSON, a network error: review I1). */
export function failedWords(e: unknown): string {
  const s = statusOf(e), m = e instanceof Error ? e.message.trim() : "";
  if (s === null || s < 400 || s >= 500) return FAILED_WORDS;
  if (!m || RAW_TITLE.test(m)) return FAILED_WORDS;
  return m;
}

export type PageState = "not-found" | "no-access" | "error";
/** 404 → not found; 403 → no access; anything else (5xx, network, a bad answer) → error with Try again. */
export const pageStateOf = (e: unknown): PageState => { const s = statusOf(e); return s === 404 ? "not-found" : s === 403 ? "no-access" : "error"; };

function Heading({ level = 1, id, children, mark }: { level?: Level; id: string; children: React.ReactNode; mark: string }) {
  const H = level === 1 ? "h1" : "h2";
  return <H id={id} className="text-lg font-semibold" {...{ [`data-${mark}-title`]: true }}>{children}</H>;
}

function useWayHome(): Way {
  const mine = useRootTarget();
  return mine ? { to: mine, label: "Go to your home" } : { to: homePageHref(), label: "Go to the home page" };
}

const box = "mx-auto my-8 max-w-xl rounded-xl border border-border bg-surface-raised px-6 py-6 text-center";

export type PageNotFoundProps = { title: string; words?: React.ReactNode; back?: Way; level?: Level; className?: string } & Marks;
/** A thing the address names that does not exist (or is not this firm's: the server answers the same 404 for both). */
export function PageNotFound({ title, words, back, level, className, ...marks }: PageNotFoundProps) {
  const home = useWayHome(), id = React.useId(), way = back ?? home;
  return (
    <section aria-labelledby={id} className={cn(box, className)} data-page-state="not-found" {...marks}>
      <Heading level={level} id={id} mark="page-state">{title}</Heading>
      <p className="mt-2 text-sm text-text-muted" data-page-state-words>{words ?? "It may have been removed, or the link may be old."}</p>
      <div className="mt-5 flex justify-center"><Link to={way.to} className={buttonVariants({ variant: "default" })} data-page-state-way>{way.label}</Link></div>
    </section>
  );
}

export type PageErrorProps = { title: string; error?: unknown; words?: React.ReactNode; onRetry: () => unknown; retrying?: boolean; back?: Way; level?: Level; className?: string } & Marks;
/** A read that failed: the heading says what could not be loaded, the words say what to do, Try again reads it again. */
export function PageError({ title, error, words, onRetry, retrying, back, level, className, ...marks }: PageErrorProps) {
  const id = React.useId();
  return (
    <section role="alert" aria-labelledby={id} className={cn(box, "border-l-4 border-l-danger", className)} data-page-state="error" {...marks}>
      <Heading level={level} id={id} mark="page-state">{title}</Heading>
      <p className="mt-2 text-sm text-text-muted" data-page-state-words>{words ?? failedWords(error)}</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        <Button busy={retrying} onClick={() => void onRetry()} data-page-state-retry>Try again</Button>
        {back ? <Link to={back.to} className={buttonVariants({ variant: "outline" })} data-page-state-way>{back.label}</Link> : null}
      </div>
    </section>
  );
}

export type PageNoAccessProps = { title?: string; words?: React.ReactNode; way?: Way; level?: Level; className?: string } & Marks;
/** A page this person may not open (a 403, or a page for another kind of person). Says whose page it is and gives one way
 *  to the person's own work; never Try again. Serves LMIA-FILE-NO-ACCESS too (a file the person may not open). A page that
 *  names the missing permission passes `words` built with ui/no-access's `noAccessLine` (kept out of this file, ADOPT-04). */
export function PageNoAccess({ title = NO_ACCESS_TITLE, words, way, level, className, ...marks }: PageNoAccessProps) {
  const home = useWayHome(), id = React.useId(), go = way ?? home;
  return (
    <section aria-labelledby={id} className={cn(box, "border-l-4 border-l-warn", className)} data-page-state="no-access" {...marks}>
      <Heading level={level} id={id} mark="page-state">{title}</Heading>
      <p className="mt-2 text-sm text-text-muted" data-page-state-words>
        {words ?? NO_ACCESS_ASK}
      </p>
      <div className="mt-5 flex justify-center"><Link to={go.to} className={buttonVariants({ variant: "default" })} data-page-state-way>{go.label}</Link></div>
    </section>
  );
}

export type PageFailedProps = {
  /** The failed read's error. */
  error: unknown;
  /** Read it again (Try again). */
  onRetry: () => unknown;
  retrying?: boolean;
  /** Heading for a failed read: "Your team could not be loaded". */
  failedTitle: string;
  /** The failed read's words, when the page marks them (default: failedWords). */
  failedWords?: React.ReactNode;
  /** Heading and words for a 404 (defaults: "Page not found"). */
  notFound?: { title: string; words?: React.ReactNode; back?: Way };
  /** For a 403: the words to show (default: the server's sentence when it has one). */
  noAccess?: { words?: React.ReactNode; title?: string; way?: Way };
  back?: Way;
  level?: Level;
  className?: string;
} & Marks;
/** One call for a page's failed read: picks PageNotFound, PageNoAccess or PageError from the answer's status. */
export function PageFailed({ error, onRetry, retrying, failedTitle, failedWords: pageWords, notFound, noAccess, back, level, className, ...marks }: PageFailedProps) {
  const state = pageStateOf(error);
  if (state === "not-found") return <PageNotFound title={notFound?.title ?? "Page not found"} words={notFound?.words} back={notFound?.back ?? back} level={level} className={className} {...marks} />;
  if (state === "no-access") {
    const said = failedWords(error), own = said !== FAILED_WORDS ? said : undefined;
    return <PageNoAccess title={noAccess?.title} words={noAccess?.words ?? own} way={noAccess?.way} level={level} className={className} {...marks} />;
  }
  return <PageError title={failedTitle} error={error} words={pageWords} onRetry={onRetry} retrying={retrying} back={back} level={level} className={className} {...marks} />;
}
