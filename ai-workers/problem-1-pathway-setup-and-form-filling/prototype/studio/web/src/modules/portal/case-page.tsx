// PF-4ps (b3) (R1.62; concept screens/R1.62/concept.md §4 "Case page", BR-1): one of the client's own cases: back to the
// cases, its title, number, stage, opened or closed day, and "Updates on this case" (the (b1) stream with ?caseId=). Any
// other id (another client's, another firm's, an unknown UUID, "abc") is the server's one 404 and draws one page, "We can't
// find that case", built from no part of the address, so no two wrong ids can be told apart. No link to the questionnaire,
// documents, signing or payments until those pages exist (concept §4: no dead links).
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loading } from "@/modules/front-office/sales/loading";
import { type Problem } from "./contract";
import { COPY } from "./copy";
import { PageHeading } from "./frame";
import { HOME, PortalCase, ReadFailed, UpdateList, instantWords, usePortalStream } from "./home-page";
import { portalApi } from "./session";
import type { SignedIn } from "./states";

const back = "inline-flex min-h-11 items-center self-start text-base font-medium text-text-link underline outline-none focus-visible:ring-2 focus-visible:ring-primary";

/** "We can't find that case" (GOV.UK page not found: plain heading, no "404", no blame, a way on). The tab says so too (review
 *  b3 N1, WCAG 2.4.2): set after the frame's own title (a microtask runs once every effect of this render has run), and given
 *  back when the page goes. */
export function NotFound({ firmKey, firm, title = HOME.notFoundTitle }: { firmKey: string; firm: string | null; title?: string }) {
  React.useEffect(() => {
    const before = document.title;
    queueMicrotask(() => { document.title = firm ? `${title} · ${firm}` : title; });
    return () => { document.title = before; };
  }, [firm, title]);
  return (
    <section className="flex flex-col gap-3" data-portal-state="not-found">
      <PageHeading>{title}</PageHeading>
      <p className="text-base" data-portal-state-words>{HOME.notFoundBody}</p>
      <Link to={`/portal/${encodeURIComponent(firmKey)}`} className={back} data-portal-go-cases>{HOME.goToCases}</Link>
    </section>
  );
}

export function CasePage(s: SignedIn) {
  const { firmKey, token, me } = s;
  const { id = "" } = useParams();
  const one = useQuery({ retry: false, refetchOnWindowFocus: true, queryKey: ["portal", firmKey, "case", id, token],
    queryFn: async () => PortalCase.parse(await portalApi(`/cases/${encodeURIComponent(id)}`, { token })) });
  // The case's own updates are read only once the case is known to be the client's (no second call for a wrong id).
  const stream = usePortalStream(s, one.data?.caseId, one.isSuccess);
  if (one.isPending) return <Loading label={COPY.loading} rows={3} />;
  if (one.isError) {
    if ((one.error as unknown as Problem).status === 404) return <NotFound firmKey={firmKey} firm={me.firm.name} />;
    return <section className="flex flex-col gap-3"><PageHeading id="case-error">{HOME.caseErrorTitle}</PageHeading><ReadFailed problem={one.error} retry={() => void one.refetch()} what="case" headingId="case-error" /></section>;
  }
  const c = one.data;
  return (
    <div className="flex flex-col gap-6" data-portal-case-page={c.caseNumber}>
      <Link to={`/portal/${encodeURIComponent(firmKey)}`} className={back} data-portal-back><span aria-hidden>← </span>{HOME.back}</Link>
      <div className="flex flex-col gap-2">
        <PageHeading dir="auto">{c.title}</PageHeading>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-base">
          <dt className="text-text-muted">{HOME.caseNumber}</dt><dd className="tabular-nums" data-case-number>{c.caseNumber}</dd>
          <dt className="text-text-muted">{HOME.stageLabel}</dt><dd data-case-stage>{c.stage ?? HOME.stageNotShown}</dd>
          <dt className="text-text-muted">{c.open ? HOME.opened : HOME.closedOn}</dt>
          <dd data-case-status={c.open ? "open" : "closed"}><time dateTime={c.open ? c.openedAt : c.closedAt ?? c.openedAt}>{instantWords(c.open ? c.openedAt : c.closedAt ?? c.openedAt)}</time></dd>
        </dl>
      </div>
      <section aria-labelledby="case-updates" className="flex flex-col gap-3" data-portal-stream={stream.isPending ? "loading" : stream.isError ? "error" : stream.data.updates.length ? "updates" : "empty"}>
        <h2 id="case-updates" tabIndex={-1} className="text-lg font-semibold outline-none">{HOME.caseUpdates}</h2>
        {stream.isPending ? <Loading label={COPY.loading} rows={2} />
          : stream.isError ? <ReadFailed problem={stream.error} retry={() => void stream.refetch()} what="stream" headingId="case-updates" />
          : stream.data.updates.length ? <UpdateList updates={stream.data.updates} showCase={false} />
          : <p className="text-base" data-portal-no-updates>{HOME.noCaseUpdates}</p>}
      </section>
    </div>
  );
}
