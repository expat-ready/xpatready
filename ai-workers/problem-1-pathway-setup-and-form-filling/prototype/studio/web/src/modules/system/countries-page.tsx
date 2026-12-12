// SA1-COUNTRY (R1.84, R1.19; SA-1-6): our console's Country settings, /system/countries, for holders of
// system/country:view (every staff role, Sample). With one country the page shows its settings, not a list: code, name,
// currency, time zone, languages and status, Draft or Active; the Platform Owner (system/country:manage) activates a Draft
// country after a confirmation. The server decides: a 409 (no published pack release, already active) shows its own words;
// without the key there is no button and the API answers 403.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Notice, Pill, Table } from "@/components/ui/controls";
import { SystemFrame, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { COUNTRY_COPY as C, COUNTRY_MANAGE_KEY, COUNTRY_VIEW_KEY, CountriesRead, currencyWords, languageWords, type Country } from "./countries-contract";

const readNow = async () => CountriesRead.parse(await systemApi("/countries"));

function StatusPill({ c }: { c: Country }) {
  return c.status === "ACTIVE" ? <Pill tone="ok" title={C.activeWords}><span aria-hidden="true">● </span>{C.active}</Pill>
    : <Pill tone="neutral" title={C.draftWords}><span aria-hidden="true">○ </span>{C.draft}</Pill>;
}

function Settings({ c, canActivate, onActivate }: { c: Country; canActivate: boolean; onActivate: (from: HTMLElement) => void }) {
  return (
    <section aria-labelledby={`country-${c.code}`} className="rounded-xl border border-border bg-surface-raised p-4" data-country={c.code} data-country-status={c.status}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id={`country-${c.code}`} className="flex items-center gap-2 text-lg font-semibold">{c.name} <StatusPill c={c} /></h2>
        {canActivate && c.status === "DRAFT" ? <Button onClick={(e) => onActivate(e.currentTarget)} className="max-sm:min-h-11" data-country-activate>{C.activate(c.name)}</Button> : null}
      </div>
      <p className="mt-1 text-sm text-text-muted" data-country-words>{c.status === "ACTIVE" ? C.activeWords : C.draftWords}{c.status === "DRAFT" ? ` ${c.releasePublished ? C.releaseReady : C.noRelease}` : ""}</p>
      <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_1fr]">
        <dt className="text-text-muted">Country code</dt><dd data-country-code>{c.code}</dd>
        <dt className="text-text-muted">Currency</dt><dd data-country-currency>{currencyWords(c.currency)}</dd>
        <dt className="text-text-muted">Time zone</dt><dd data-country-zone>{c.timeZone}</dd>
        <dt className="text-text-muted">Languages</dt><dd data-country-languages>{c.languages.map(languageWords).join(", ")}</dd>
        <dt className="text-text-muted">Status</dt><dd>{c.status === "ACTIVE" ? C.active : C.draft}{c.activatedAt ? `, since ${new Date(c.activatedAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: c.timeZone })} (${c.timeZone})` : ""}</dd>
      </dl>
      {!canActivate && c.status === "DRAFT" ? <p className="mt-3 text-sm text-text-muted" data-country-read-only>{C.readOnly}</p> : null}
    </section>
  );
}

/** Break F6: once activated the button is gone, so the focus goes to the page's heading, not back to it. onDone points the
 *  dialog's own focus return (returnFocus, which runs after the dialog unmounts) at the heading: a separate focus call could
 *  run first and then lose to the return, which put the focus on the button the refetch removes, so on the body (R1.84 race). */
function ActivateDialog({ c, onClose, onDone, returnFocus }: { c: Country; onClose: () => void; onDone: (words: string) => void; returnFocus: () => HTMLElement | null }) {
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const send = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await systemApi(`/countries/${c.code}/activate`, { method: "POST", json: {} }); onDone(C.activated(c.name)); }
    catch (x) { setError(x instanceof SystemApiError && x.status < 500 && x.message ? x.message : C.saveFailed); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={C.activate(c.name)} description={C.confirmLead(c.name)} returnFocus={returnFocus}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={() => void send()} data-country-confirm>{C.activate(c.name)}</Button></>}>
      {error ? <p role="alert" className="text-sm text-text-danger" data-country-error>{error}</p> : null}
    </Dialog>
  );
}

function CountriesBody() {
  const me = useSystemStaff(), token = useSystemToken(), qc = useQueryClient();
  const q = useQuery({ queryKey: ["sys", "countries", token], enabled: !!token, retry: false, queryFn: readNow });
  const [open, setOpen] = React.useState<Country | null>(null), [done, setDone] = React.useState<string | null>(null);
  const last = React.useRef<HTMLElement | null>(null);
  const refused = q.error instanceof SystemApiError ? q.error : null;
  const many = (q.data?.countries.length ?? 0) > 1;
  const head = <header className="min-w-0">
    <h1 id="countries-title" tabIndex={-1} className="text-2xl font-semibold outline-none">{many ? C.titleMany : C.title}</h1>
    <p className="mt-1 max-w-3xl text-sm text-text-muted">{C.lead}</p>
    {done ? <p role="status" className="mt-1 text-sm text-text-ok" data-done>{done}</p> : null}
  </header>;
  if (!me.keys.includes(COUNTRY_VIEW_KEY) || refused?.status === 403)
    return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head}<Notice tone="danger" title="Not available"><span data-countries-refused>{refused?.message ?? "Your roles do not include the permission this page needs."}</span></Notice></div>;
  if (!q.data) return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head}
    {q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-countries-error>{refused?.message || C.loadFailed}</span></Notice>
      : <p role="status" className="text-sm text-text-muted" data-loading>Loading the countries…</p>}</div>;
  const { countries, canActivate } = q.data;
  const may = canActivate && me.keys.includes(COUNTRY_MANAGE_KEY);
  const activate = (c: Country, from: HTMLElement) => { last.current = from; setDone(null); setOpen(c); };
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4" data-countries-page>
      {head}
      {!countries.length ? <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{C.none}</p>
        // SA-1-6: one country → its settings, not a list.
        : !many ? <Settings c={countries[0]} canActivate={may} onActivate={(from) => activate(countries[0], from)} />
          : <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={C.titleMany}><Table label={C.titleMany} head={["Country", "Code", "Currency", "Time zone", "Status"]}>
            {countries.map((c) => <tr key={c.code} data-country={c.code} data-country-status={c.status}>
              <td className="text-sm">{c.name}</td><td className="text-sm">{c.code}</td><td className="text-sm">{currencyWords(c.currency)}</td><td className="text-sm">{c.timeZone}</td>
              <td className="text-sm"><StatusPill c={c} />{may && c.status === "DRAFT" ? <Button size="sm" variant="outline" className="ml-2" onClick={(e) => activate(c, e.currentTarget)} data-country-activate>{C.activate(c.name)}</Button> : null}</td>
            </tr>)}
          </Table></div>}
      {open ? <ActivateDialog c={open} returnFocus={() => last.current} onClose={() => { setOpen(null); void qc.invalidateQueries({ queryKey: ["sys", "countries"] }); }}
        onDone={(w) => { last.current = document.getElementById("countries-title"); setOpen(null); setDone(w); void qc.invalidateQueries({ queryKey: ["sys", "countries"] }); }} /> : null}
    </div>
  );
}

export function CountriesPage() {
  return <SystemFrame crumbs={[{ label: "Country settings" }]}><CountriesBody /></SystemFrame>;
}
