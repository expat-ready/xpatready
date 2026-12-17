// CORP-NAV (R1.80; founder P-1040): the corporate module's two pages in the one firm workspace. "Employers" lists the
// firm's employers (its Company clients); an employer's page lists its workers' cases and its own filings from the
// records the firm already holds (an employer file's positions and its worker-permit case links). The server decides
// everything (api/src/case-delivery/corporate/employers.ts): when the firm's plan does not include the corporate module
// both addresses answer 404 and the page is the one not-found body, as for any unknown address; a case the person may not
// open is shown by its number only. Nothing is written here.
import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { PageScaffold } from "@/components/frame";
import { NotFoundBody } from "@/components/not-found-page";
import { Button, Notice, Table } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { NOT_FOUND_CRUMB, PlatformFrame } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";

export const EMPLOYERS_PATH = "/corporate/employers";
export const employerPath = (id: string) => `${EMPLOYERS_PATH}/${id}`;

const Line = z.object({ id: z.string(), number: z.string(), name: z.string() });
const CaseRef = z.object({ id: z.string().nullable(), case_number: z.string(), can_open: z.boolean(), status: z.string() });
export const EmployersView = z.object({ employers: z.array(Line.extend({ filings: z.number(), worker_cases: z.number() })), more: z.boolean() });
export const EmployerView = z.object({ employer: Line, filings: z.array(CaseRef), workers: z.array(CaseRef.extend({ worker: z.string().nullable(), filing: CaseRef })) });
export const CaseEmployerView = z.object({ employer: Line.nullable(), employers: z.array(Line) });
type CaseRef = z.infer<typeof CaseRef>;

/** A case's state in words (the case record's own two states). */
export const caseStateWords = (status: string) => (status === "CLOSED" ? "Closed" : "Open");
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const isNotFound = (e: unknown) => e instanceof StaffApiError && e.status === 404;
const EMPTY = "rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted";

/** A case by its number: a link when the person may open it, else the number with the reason in words. */
function CaseLink({ c }: { c: CaseRef }) {
  return c.id && c.can_open
    ? <Link to={`/cases/${c.id}`} className="font-medium text-text-link hover:underline" data-case-link={c.case_number}>{c.case_number}</Link>
    : <span data-case-closed-to-me={c.case_number}>{c.case_number}<span className="text-text-muted"> · not shared with you</span></span>;
}

function Failed({ error, retry }: { error: unknown; retry: () => void }) {
  const refused = error instanceof StaffApiError && error.status === 403;
  return (
    <Notice tone={refused ? "warn" : "danger"} title={refused ? "You do not have access to cases" : "This page could not be read"} action={refused ? undefined : <Button size="sm" variant="secondary" onClick={retry}>Try again</Button>}>
      <span data-corporate-failed>{refused ? "Ask an Owner or Admin of your firm for the right to see cases." : "Check your connection and try again."}</span>
    </Notice>
  );
}
const Loading = () => <div className="flex flex-col gap-2" data-corporate-loading aria-busy="true"><Skeleton className="h-8 w-64" /><Skeleton className="h-24 w-full" /></div>;

function useRead<T>(key: string[], path: string, parse: (x: unknown) => T) {
  const token = useStaffToken();
  return useQuery({ queryKey: ["pf", "corporate", ...key, token], enabled: !!token, retry: false, queryFn: async () => parse(await staffApi<unknown>(path)) });
}

/** /corporate/employers: the firm's employers with their filings and worker cases counted. */
export function EmployersPage() {
  const q = useRead(["employers"], "/runtime/corporate/employers", (x) => EmployersView.parse(x));
  if (isNotFound(q.error)) return <PlatformFrame crumbs={[{ label: NOT_FOUND_CRUMB }]}><NotFoundBody back={{ to: "/home", label: "Back to Home" }} /></PlatformFrame>;
  const v = q.data;
  return (
    <PlatformFrame crumbs={[{ label: "Employers" }]}>
      <div className="mx-auto flex max-w-6xl flex-col gap-4" data-employers-page>
        <PageScaffold title="Employers" intro={<p className="mt-1 text-sm text-text-muted">Your firm's company clients, with their filings and their workers' cases.</p>} />
        {q.isError ? <Failed error={q.error} retry={() => void q.refetch()} /> : !v ? <Loading />
          : !v.employers.length ? <p className={EMPTY} data-empty>No employers yet. A company becomes an employer here when it is added as a client. <Link className="text-text-link underline" to="/front-office/pipeline?type=corporate" data-empty-next>Open corporate prospects</Link></p>
          : <>
              <Table label="Employers" head={["Employer", "Client code", "Filings", "Workers' cases"]}>
                {v.employers.map((e) => <tr key={e.id} data-employer-row={e.id}>
                  <td><Link to={employerPath(e.id)} className="font-medium text-text-link hover:underline [overflow-wrap:anywhere]">{e.name}</Link></td>
                  <td>{e.number}</td><td className="tabular-nums">{e.filings}</td><td className="tabular-nums" data-employer-workers={e.worker_cases}>{e.worker_cases}</td>
                </tr>)}
              </Table>
              {v.more ? <p className="text-sm text-text-muted" data-employers-more>Showing the newest {v.employers.length} employers. Find an older one in Clients.</p> : null}
            </>}
      </div>
    </PlatformFrame>
  );
}

/** /corporate/employers/:id: one employer, its workers' cases and its filings. */
export function EmployerPage() {
  const { id = "" } = useParams();
  const q = useRead(["employer", id], `/runtime/corporate/employers/${encodeURIComponent(id)}`, (x) => EmployerView.parse(x));
  if (isNotFound(q.error)) return <PlatformFrame crumbs={[{ label: NOT_FOUND_CRUMB }]}><NotFoundBody back={{ to: "/home", label: "Back to Home" }} /></PlatformFrame>;
  const v = q.data, name = v?.employer.name ?? "Employer";
  return (
    <PlatformFrame crumbs={[{ label: "Employers", to: EMPLOYERS_PATH }, { label: name }]} back={{ to: EMPLOYERS_PATH, label: "Employers" }}>
      <div className="mx-auto flex min-w-0 max-w-6xl flex-col gap-6 [overflow-wrap:anywhere]" data-employer-page={v?.employer.id ?? ""}>{/* break m1: a long name with no space wraps, the page never scrolls sideways */}
        {q.isError ? <><PageScaffold title={name} /><Failed error={q.error} retry={() => void q.refetch()} /></> : !v ? <Loading /> : <>
          <PageScaffold title={v.employer.name}
            intro={<p className="mt-1 text-sm text-text-muted" data-employer-summary>Client code {v.employer.number} · {count(v.workers.length, "worker's case", "workers' cases")} · {count(v.filings.length, "filing", "filings")}</p>}
            actions={<Button asChild variant="secondary"><Link to={`/clients/${v.employer.id}`} data-employer-client>Open the client record</Link></Button>} />
          <section aria-labelledby="employer-workers-h" className="flex flex-col gap-2">
            <h2 id="employer-workers-h" className="text-lg font-semibold">Workers' cases</h2>
            {!v.workers.length ? <p className={EMPTY} data-empty="workers">No worker's case is linked to this employer's filings yet.</p>
              : <Table label="Workers' cases" head={["Case", "Worker", "State", "Employer filing"]}>
                  {v.workers.map((w) => <tr key={w.case_number} data-worker-case={w.case_number}>
                    <td><CaseLink c={w} /></td><td className="[overflow-wrap:anywhere]">{w.worker ?? <span className="text-text-muted">Not shown</span>}</td>
                    <td>{caseStateWords(w.status)}</td><td><CaseLink c={w.filing} /></td>
                  </tr>)}
                </Table>}
          </section>
          <section aria-labelledby="employer-filings-h" className="flex flex-col gap-2">
            <h2 id="employer-filings-h" className="text-lg font-semibold">Employer filings</h2>
            {!v.filings.length ? <p className={EMPTY} data-empty="filings">No filing for this employer yet.</p>
              : <Table label="Employer filings" head={["Case", "State"]}>
                  {v.filings.map((f) => <tr key={f.case_number} data-employer-filing={f.case_number}><td><CaseLink c={f} /></td><td>{caseStateWords(f.status)}</td></tr>)}
                </Table>}
          </section>
        </>}
      </div>
    </PlatformFrame>
  );
}
