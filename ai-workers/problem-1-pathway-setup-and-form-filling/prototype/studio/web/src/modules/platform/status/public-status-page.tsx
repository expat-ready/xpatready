// PL-8 part 1 (CR-352; P-944 research §3 G4): the public /status page. No sign-in; one read, GET /api/health/status, asked
// again every minute. While maintenance mode is on: "Under maintenance" with PF-113's English and French messages and the
// expected end. Then the five parts, each Working, Not working or Not checked yet in words with an icon (never colour
// alone). No firm's data: the answer holds only these words (api/src/platform/status/public-status.ts). Brand (P-994):
// the team's tokens and components only, sizes 12 to 24 px.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CircleCheck, CircleX, Clock, Wrench } from "lucide-react";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { PublicFooter } from "@/components/public-footer";
import { Notice, Pill } from "@/components/ui/controls";
import { PART_HINT, PART_LABEL, readStatus, REFRESH_MS, STATE_WORDS, STATUS_COPY as C, type PublicStatus } from "./contract";

function Place() { useWhere([{ label: "Status" }], null); return null; }
const LOOK = { WORKING: { tone: "ok", Icon: CircleCheck }, NOT_WORKING: { tone: "danger", Icon: CircleX }, CHECKING: { tone: "neutral", Icon: Clock }, MAINTENANCE: { tone: "warn", Icon: Wrench } } as const;
const moment = (iso: string, lang: "en" | "fr") => new Date(iso).toLocaleString(lang === "fr" ? "fr-CA" : "en-CA", { dateStyle: "medium", timeStyle: "short" });

function Maintenance({ m }: { m: Extract<PublicStatus["maintenance"], { on: true }> }) {
  return (
    <Notice tone="warn" title={C.maintenance} className="mb-4">
      <span data-status-maintenance>
        <span lang="fr" className="block text-xs">{C.maintenanceFr}</span>
        <span dir="auto" className="mt-2 block text-text [overflow-wrap:anywhere]" data-status-message="en">{m.messageEn}</span>
        <span lang="fr" dir="auto" className="mt-2 block text-text [overflow-wrap:anywhere]" data-status-message="fr">{m.messageFr}</span>
        <span className="mt-2 block" data-status-end>{m.estimatedEnd ? <>{C.end} {moment(m.estimatedEnd, "en")} · <span lang="fr">{C.endFr} {moment(m.estimatedEnd, "fr")}</span></> : <>{C.noEnd} <span lang="fr">{C.noEndFr}</span></>}</span>
      </span>
    </Notice>
  );
}

export function PublicStatusPage() {
  React.useEffect(() => { document.title = `Status · ${APP_NAME}`; }, []);
  const q = useQuery({ queryKey: ["public", "status"], queryFn: readStatus, retry: false, gcTime: 0, refetchInterval: REFRESH_MS, refetchIntervalInBackground: false, refetchOnWindowFocus: true });
  const notWorking = q.data?.parts.filter((p) => p.state === "NOT_WORKING").length ?? 0;
  return (
    <Frame area="outside" title="Status">
      <Place />
      <section aria-labelledby="status-h" className="mx-auto mt-6 max-w-3xl" data-public-status>
        <h1 id="status-h" className="text-2xl font-semibold">{C.title}</h1>
        <p className="mb-4 mt-1 text-sm text-text-muted">{C.subtitle}</p>
        {q.data?.maintenance.on ? <Maintenance m={q.data.maintenance} /> : null}
        {q.isError && !q.data ? <Notice tone="danger" title={C.unreadable} className="mb-4"><span data-status-unreadable>{C.unreadableBody}</span></Notice> : null}
        {q.isPending ? <p className="text-sm text-text-muted" aria-live="polite">Reading the status…</p> : null}
        {q.data ? (
          <>
            <p className="mb-3 text-base font-medium" aria-live="polite" data-status-summary>{q.data.maintenance.on ? C.inMaintenance : notWorking ? C.someNot(notWorking) : q.data.parts.every((p) => p.state === "WORKING") ? C.allWorking : C.checking}</p>
            <ul aria-label="Parts of ExpatReady" className="rounded-lg border border-border bg-surface-raised">
              {q.data.parts.map((p) => {
                const look = LOOK[p.state];
                return (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 last:border-b-0" data-status-part={p.id} data-status-state={p.state}>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold">{PART_LABEL[p.id]}</h2>
                      <p className="text-sm text-text-muted">{PART_HINT[p.id]}</p>
                    </div>
                    <Pill tone={look.tone} className="text-xs"><look.Icon aria-hidden="true" className="size-3.5" /><span data-status-words>{STATE_WORDS[p.state]}</span></Pill>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs text-text-muted" data-status-asof>{C.checked(moment(q.data.asOf, "en"))}{q.isError ? ` ${C.unreadable}.` : ""}</p>
          </>
        ) : null}
        <p className="mt-6 text-sm text-text-muted">{C.trust} <Link className="text-text-link underline" to="/trust">Trust</Link>.</p>
      </section>
      <PublicFooter />
    </Frame>
  );
}
