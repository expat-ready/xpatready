// FO-7s5 (R1.111; concept screens/fo-7s-money/concept-payments.md (j) "Exports"; AG-6-31 rules 1-4, 10, §6, §8): Money › Exports at
// /money/exports, only for agent/billing:export (the menu item is absent without it; the page then says so in words). Pick a
// period and the files (Trust ledger only while trust shows), start one background job (FO-7r part 3), and the page follows
// it: Preparing → Ready with one Download per CSV, a header-only file saying "No records in this period", and when the link
// ends; Failed and Expired say what to do in words. The job's id is kept in the address (?export=<id>), so a reload or a later
// visit finds it; another firm's id is the same "not found" as an unknown one. Amounts stay in their own currency in the files.
import * as React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Button, Field, Input, Notice, Pill } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { endSession, setStaffToken, staffApi, StaffApiError, staffToken, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../area";
import { day } from "../invoices/contract";
import { useShortfall } from "../trust/state";
import { EXPIRED_WORDS, EXPORT_KEY, ExportState, exportIdOf, kindLabel, KINDS, kindsFor, NO_RECORDS, periodProblem, STATE_WORDS, whenWords, cutWords, DefaultPeriod, type Kind } from "./contract";
import { NoAccess } from "@/components/ui/no-access";

const API = "/front-office/money/exports";

/** The CSV needs the bearer token, so it is fetched and saved, not linked. A 410 (the link expired) is returned, not thrown. */
async function download(url: string): Promise<"OK" | "EXPIRED"> {
  const token = staffToken();
  const res = await fetch(url, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (res.status === 410) return "EXPIRED";
  if (!res.ok) {
    const t = await res.text(); let d: unknown = t; try { d = JSON.parse(t); } catch { /* text */ }
    if (res.status === 401 && staffToken() === token) { if (token) endSession("NOT_SIGNED_IN"); else setStaffToken(null); }
    throw new StaffApiError(res.status, problemOf(d, res.status));
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "export.csv";
  const href = URL.createObjectURL(await res.blob()), a = document.createElement("a");
  a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
  return "OK";
}

function Status({ id, onAgain }: { id: string; onAgain: () => void }) {
  const token = useStaffToken(), [expired, setExpired] = React.useState(false), [problem, setProblem] = React.useState<string | null>(null), [busy, setBusy] = React.useState<string | null>(null);
  const q = useQuery({ queryKey: ["fo", "money", "exports", token, id], enabled: !!token, retry: false,
    queryFn: async () => ExportState.parse(await staffApi(`${API}/${id}`)),
    refetchInterval: (s) => (s.state.data?.state === "QUEUED" ? 2000 : false) });
  const again = <Button variant="outline" onClick={onAgain} data-export-again>Start another export</Button>;
  if (q.isError) {
    const e = q.error instanceof StaffApiError ? q.error : null;
    return e?.status === 404
      ? <Notice tone="info" title="Export not found" action={again}><span data-export-missing>There is no export at this address, or it is not one of your firm's.</span></Notice>
      : <Notice tone="danger" title="Could not load this export" action={again}><span data-export-error>{e?.message ?? "Please reload the page."}</span></Notice>;
  }
  if (!q.data) return <Loading label="Loading the export" rows={2} />;
  const x = q.data, state = expired ? "EXPIRED" : x.state, w = STATE_WORDS[state];
  const get = async (kind: string, url: string) => {
    setBusy(kind); setProblem(null);
    try { if ((await download(url)) === "EXPIRED") { setExpired(true); void q.refetch(); } }
    catch (e) { setProblem(e instanceof StaffApiError ? e.message : "Could not download the file. Please try again."); }
    finally { setBusy(null); }
  };
  return (
    <section aria-labelledby="export-h" className="flex flex-col gap-4 rounded-xl border border-border bg-surface-raised p-4" data-export={state}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="export-h" className="text-lg font-semibold">Export for {day(x.from)} to {day(x.to)}</h2>
        <Pill tone={w.tone}>{w.label}</Pill>
      </div>
      <p className="text-sm" role="status" data-export-words>{expired ? EXPIRED_WORDS : w.words}</p>
      {state === "READY" ? (
        <>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border" data-export-files>
            {x.files.map((f) => {
              const rows = x.rows?.[f.kind] ?? null;
              return (
                <li key={f.kind} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2" data-export-file={f.kind}>
                  <div className="min-w-0"><p className="text-sm font-medium">{kindLabel(f.kind)}</p>
                    <p className="text-xs text-text-muted" data-export-rows={rows ?? undefined}>{rows === 0 ? NO_RECORDS : rows === null ? "CSV" : `${rows.toLocaleString("en-CA")} ${rows === 1 ? "row" : "rows"}`}</p></div>
                  <Button variant="outline" size="sm" busy={busy === f.kind} disabled={!!busy} onClick={() => void get(f.kind, `/api${f.url.replace(/^\/api/, "")}`)} aria-label={`Download ${kindLabel(f.kind)} CSV`} data-export-download={f.kind}>Download</Button>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-text-muted" data-export-expires>Links expire {whenWords(x.expiresAt, day)} (Sample). Amounts are in their own currency, never converted or added together; {cutWords(x.zone)}.</p>
        </>
      ) : null}
      {problem ? <Notice tone="danger" title="Could not download the file"><span data-export-download-error>{problem}</span></Notice> : null}
      <div>{again}</div>
    </section>
  );
}

function Start({ trustShows, trustUnknown, onStarted }: { trustShows: boolean; trustUnknown: boolean; onStarted: (id: string) => void }) {
  const token = useStaffToken();
  const period = useQuery({ queryKey: ["fo", "money", "exports", token, "period"], enabled: !!token, retry: false, queryFn: async () => DefaultPeriod.parse(await staffApi(`${API}/period`)) });
  if (period.isError) return <Notice tone="danger" title="Could not load the export form"><span data-export-error>{period.error instanceof StaffApiError ? period.error.message : "Please reload the page."}</span></Notice>;
  if (!period.data) return <Loading label="Loading" rows={2} />;
  return <StartForm key={period.data.zone} trustShows={trustShows} trustUnknown={trustUnknown} period={period.data} onStarted={onStarted} />;
}

function StartForm({ trustShows, trustUnknown, period, onStarted }: { trustShows: boolean; trustUnknown: boolean; period: DefaultPeriod; onStarted: (id: string) => void }) {
  const offered = kindsFor(trustShows);
  const [from, setFrom] = React.useState(period.from), [to, setTo] = React.useState(period.to), [kinds, setKinds] = React.useState<Kind[]>(offered);
  const [tried, setTried] = React.useState(false), id = React.useRef<string | null>(null), sending = React.useRef(false);
  // break m1: one export id per form, sent again by any repeat of Start (the API answers the same id once), and a ref guard
  const start = useMutation({ mutationFn: async () => { id.current ??= crypto.randomUUID(); return ExportState.parse(await staffApi(`${API}`, { method: "POST", json: { id: id.current, from, to, kinds: offered.filter((k) => kinds.includes(k)) } })); },
    onSuccess: (x) => onStarted(x.id), onSettled: () => { sending.current = false; },
    onError: (e) => { if (e instanceof StaffApiError && e.status === 409) id.current = null; } });   // break round 2 n3: a used id is never sent again
  const local = periodProblem(from, to), none = !kinds.length;
  const e = start.error instanceof StaffApiError ? start.error : null, apiField = e ? (["from", "to", "kinds"].find((f) => e.field(f)) ?? null) : null;
  const err = (f: "from" | "to") => (tried && local?.field === f ? local.words : apiField === f ? e!.field(f) : null);
  const go = () => { setTried(true); if (local || none || sending.current) return; sending.current = true; start.mutate(); };
  return (
    <form className="flex flex-col gap-5 rounded-xl border border-border bg-surface-raised p-4" aria-labelledby="start-h" onSubmit={(ev) => { ev.preventDefault(); go(); }} data-export-start>
      <h2 id="start-h" className="text-lg font-semibold">New export</h2>
      <div className="grid max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="From" error={err("from")}><Input type="date" value={from} onChange={(ev) => { setFrom(ev.target.value); id.current = null; }} data-export-from /></Field>
        <Field label="To" error={err("to")}><Input type="date" value={to} onChange={(ev) => { setTo(ev.target.value); id.current = null; }} data-export-to /></Field>
      </div>
      <p className="-mt-3 text-xs text-text-muted" data-export-zone>Days are your firm's, in {period.zone}: the same days as Money › Invoices and the client statement.</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-xs font-medium text-text">Files (one CSV each)</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {KINDS.filter((k) => offered.includes(k.kind)).map((k) => (
            <label key={k.kind} className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" checked={kinds.includes(k.kind)} onChange={(ev) => { id.current = null; setKinds((s) => (ev.target.checked ? [...s, k.kind] : s.filter((x) => x !== k.kind))); }} data-export-kind={k.kind} />{k.label}
            </label>
          ))}
        </div>
        {trustUnknown ? <p className="text-xs text-text-muted" data-export-trust-unknown>Could not load every file choice. Reload the page to try again.</p> : null}
        {tried && none ? <p role="alert" className="text-xs text-text-danger" data-export-none>Choose at least one file.</p> : null}
      </fieldset>
      {start.isError && (!apiField || apiField === "kinds") ? <Notice tone="danger" title="The export did not start"><span data-export-refusal>{e?.status === 409 ? "This export could not start. Start the export again." : (apiField && e?.field(apiField)) || e?.message || "Please try again."}</span></Notice> : null}
      <div><Button type="submit" busy={start.isPending} disabled={start.isPending} data-export-go>Start export</Button></div>
    </form>
  );
}

function Body() {
  const me = usePlatformStaff(), [params, setParams] = useSearchParams(), raw = params.get("export"), id = exportIdOf(raw);
  const allowed = me.keys.includes(EXPORT_KEY), trust = useShortfall(allowed);
  const header = (
    <header className="flex flex-col gap-2"><MoneyMenuSmall keys={me.keys} /><h1 className="text-2xl font-semibold">Exports</h1>
      <p className="text-sm text-text-muted">One CSV per kind of record for a period, for your bookkeeper.</p></header>
  );
  if (!allowed) return <div className="flex flex-col gap-6">{header}<NoAccess need={EXPORT_KEY} data-exports-refused /></div>;
  return (
    <div className="flex flex-col gap-6" data-exports>
      {header}
      {raw !== null && !id ? <Notice tone="info" title="Export not found" action={<Button variant="outline" onClick={() => setParams({})} data-export-again>Start another export</Button>}><span data-export-missing>There is no export at this address, or it is not one of your firm's.</span></Notice>
        : id ? <Status key={id} id={id} onAgain={() => setParams({}, { replace: false })} />
        : trust.isLoading ? <Loading label="Loading" rows={2} />
        : <Start trustShows={trust.isSuccess} trustUnknown={trust.isError && !(trust.error instanceof StaffApiError && trust.error.status === 404)} onStarted={(x) => setParams({ export: x })} />}
    </div>
  );
}

export function ExportsPage() {
  return <PlatformFrame area={MONEY_AREA} crumbs={[{ label: "Exports" }]}><Body /></PlatformFrame>;
}
