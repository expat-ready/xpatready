// PF-119 part 2 (R1.119; SA-8-26, SA8-D15; BACKLOG row PF-119 "Part 2"): our console's Integrations status page,
// /system/integrations, for holders of system/integration:view (the Owner, Admin and Support). One row per outside service:
// its state in words with an icon (never colour alone), its key facts, when it was last checked and last worked, the last
// error (time and redacted words) and, when it is not Working, what to do. Read-only: the page has no input that changes a
// setting, and Refresh asks part 1's GET /api/system/integrations again; it never runs a check (the job does, every 5
// minutes, Sample). Without the key: the no-key words, and the API's own 403 words if it refuses.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, CircleMinus, CircleX, Clock, FlaskConical, RefreshCw } from "lucide-react";
import { Button, Notice, Pill } from "@/components/ui/controls";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { momentWords } from "./contract";
import { NOT_YOURS } from "./placeholders/sections";
import { useRecording } from "@/lib/demo-chrome";
import { filmIntegration } from "./film-words";
import { factName, orderedFacts, INTEGRATIONS_COPY as C, INTEGRATIONS_KEY, IntegrationsList, lookOf, type IntegrationItem, type StateLook } from "./integrations-contract";

const ICONS: Record<StateLook["icon"], typeof CircleCheck> = { check: CircleCheck, x: CircleX, flask: FlaskConical, minus: CircleMinus, clock: Clock };

/** The state: an icon and the answer's own words (the words carry the meaning; the icon and colour only repeat it). */
function StateMark({ i }: { i: IntegrationItem }) {
  const look = lookOf(i), Icon = ICONS[look.icon];
  return (
    <Pill tone={look.tone} className="text-xs" title={i.stale ? "Out of date: the checks have stopped" : undefined}>
      <Icon aria-hidden="true" className="size-3.5" data-icon={look.icon} />
      <span data-int-state-words>{i.stateWords}</span>
    </Pill>
  );
}

function Row({ i }: { i: IntegrationItem }) {
  const facts = orderedFacts(i.facts);
  const id = `int-${i.service}`;
  return (
    <li aria-labelledby={id} className="grid gap-3 border-b border-border px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(12rem,1fr)_minmax(14rem,1.2fr)_minmax(16rem,1.6fr)]"
      data-int-row={i.service} data-int-state={i.state ?? "CHECKING"}>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 id={id} className="text-sm font-semibold [overflow-wrap:anywhere]">{i.label}</h3>
        <StateMark i={i} />
      </div>
      <dl className="grid min-w-0 content-start self-start grid-cols-[8.5rem_1fr] gap-x-3 gap-y-0.5 text-sm" data-int-facts>
        {facts.map(([k, v]) => <React.Fragment key={k}><dt className="text-text-muted">{factName(k)}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></React.Fragment>)}
        <dt className="text-text-muted">{C.lastChecked}</dt><dd>{i.checkedAt ? <time dateTime={i.checkedAt}>{momentWords(i.checkedAt)}</time> : C.never}</dd>
        <dt className="text-text-muted">{C.lastSuccess}</dt><dd data-int-last-success>{i.lastSuccessAt ? <time dateTime={i.lastSuccessAt}>{momentWords(i.lastSuccessAt)}</time> : C.never}</dd>
      </dl>
      <div className="flex min-w-0 flex-col gap-2 text-sm">
        <div>
          <p className="text-xs font-medium text-text-muted">{C.lastError}</p>
          {i.lastError ? <p className="[overflow-wrap:anywhere]" data-int-error><time dateTime={i.lastError.at} className="text-text-muted">{momentWords(i.lastError.at)}</time>: {i.lastError.words}</p>
            : <p className="text-text-muted" data-int-no-error>{C.noError}</p>}
        </div>
        {i.whatToDo ? <div className="rounded-lg border border-border bg-surface-sunken px-3 py-2" data-int-todo>
          <p className="text-xs font-medium text-text-muted">{C.whatToDo}</p>
          <p className="[overflow-wrap:anywhere]">{i.whatToDo}</p>
        </div> : null}
      </div>
    </li>
  );
}

function IntegrationsBody() {
  const me = useSystemStaff(), token = useSystemToken();
  const recording = useRecording();
  const mayView = me.keys.includes(INTEGRATIONS_KEY);
  const q = useQuery({ queryKey: ["sys", "integrations", token], enabled: !!token && mayView, retry: false, refetchOnWindowFocus: false,
    queryFn: async () => IntegrationsList.parse(await systemApi("/integrations")) });
  const [said, setSaid] = React.useState<string | null>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (q.data && takeArrival()) heading.current?.focus(); }, [q.data]);
  const refused = q.error instanceof SystemApiError ? q.error : null;
  // Refresh reads the list again (GET only); the checks keep their own 5-minute round.
  const refresh = async () => {
    setSaid(null);
    const r = await q.refetch();
    // A failed read is said once, in the notice above the list (review r1 Nit 2).
    setSaid(r.isError ? null : C.refreshed(momentWords(new Date(r.dataUpdatedAt || Date.now()).toISOString())));
  };
  const head = (withRefresh: boolean) => (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 id="int-title" ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-text-muted">{C.lead}</p>
        <p role="status" className="mt-1 text-sm text-text-muted" data-int-said>{said ?? (q.data && !q.isError ? C.readAt(momentWords(new Date(q.dataUpdatedAt).toISOString())) : "")}</p>
      </div>
      {withRefresh ? <Button variant="outline" busy={q.isFetching} onClick={() => void refresh()} className="max-sm:min-h-11" data-int-refresh>
        <RefreshCw aria-hidden="true" className="size-4" />{C.refresh}</Button> : null}
    </header>
  );
  if (!mayView || refused?.status === 403)
    return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head(false)}<Notice tone="warn" title="Not available"><span data-int-refused>{refused?.message ?? NOT_YOURS}</span></Notice></div>;
  if (!q.data) return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head(false)}
    {q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-int-load-error>{refused?.message || C.loadFailed}</span></Notice>
      : <p role="status" className="text-sm text-text-muted" data-loading>{C.loading}</p>}</div>;
  const items = q.data.items.map((i) => filmIntegration(i, recording));   // QA-1309: the film's words while recording
  const counts: Record<string, number> = {};
  for (const i of items) counts[i.stateWords] = (counts[i.stateWords] ?? 0) + 1;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      {head(true)}
      {q.isError ? <Notice tone="danger"><span data-int-refresh-error>{C.refreshFailed}</span></Notice> : null}
      <section aria-labelledby="int-services" className="flex flex-col gap-2">
        <h2 id="int-services" className="text-base font-semibold">Services <span className="text-sm font-normal text-text-muted" data-int-summary>{C.summary(counts)}</span></h2>
        {!items.length ? <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted" data-int-empty>{C.empty}</p>
          : <ul className="rounded-xl border border-border bg-surface-raised" data-int-list>{items.map((i) => <Row key={i.service} i={i} />)}</ul>}
      </section>
    </div>
  );
}

export function IntegrationsPage() {
  return <SystemFrame crumbs={[{ label: C.title }]}><IntegrationsBody /></SystemFrame>;
}
