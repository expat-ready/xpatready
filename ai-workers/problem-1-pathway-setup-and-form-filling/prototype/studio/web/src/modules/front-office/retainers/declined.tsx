// FO-5sd (R1.55 W3, map row 55 "a decline kept with its reason"): what a Declined retainer says on its page and on the
// prospect's card: who declined, when, and the client's own reason word for word (FO-5d (1) keeps it on the signer). Read
// from FO-6 part 3's staff signing state (`GET retainers/:id/signing`, key agent/retainer:show with the prospect's
// own-or-all rule: another firm's or an unseen retainer is the one 404, so nothing shows). Edit and resend (version n+1,
// FO-5s) stays the next step. A retainer marked Declined with no client decline recorded (an old or hand-made one) says
// only that it was declined.
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Notice } from "@/components/ui/controls";
import { staffApi } from "../sales/session";
import { dateTimeWords, LOADING_TIME } from "@/lib/format";
import { useFirmZone } from "@/lib/firm-zone";

const Signing = z.object({
  signers: z.array(z.object({ role: z.string(), name: z.string(), declinedAt: z.string().nullable().optional(), declineReason: z.string().nullable().optional() })),
}).passthrough();
/** QA-613: through the one formatter (lib/format.ts), in the firm's zone; "…" while the zone loads. */
const day = (iso: string, zone: string | null) => (zone ? dateTimeWords(iso, zone) : LOADING_TIME);
/** A sentence's full stop, never a second one after "a.m." (the walk: "4:48 a.m.."). */
const stop = (s: string) => (s.endsWith(".") ? s : `${s}.`);

/** The client's decline of a Declined retainer, or null while loading, when none is recorded, or when it cannot be read. */
export function useDecline(retainerId: string, declined: boolean) {
  const q = useQuery({ enabled: declined, queryKey: ["fo", "retainers", retainerId, "signing"], retry: false,
    queryFn: async () => Signing.parse(await staffApi(`/front-office/retainers/${retainerId}/signing`)) });
  const s = q.data?.signers.find((x) => x.role === "CLIENT" && x.declinedAt);
  return s?.declinedAt ? { name: s.name, at: s.declinedAt, reason: s.declineReason?.trim() ? s.declineReason : null } : null;
}

/** The page's panel: "<client> declined version n on <date>." with the reason (or "No reason given."); the next step only
 *  to a person who may edit (review I1, as the Sent notice). */
export function DeclinedNotice({ retainerId, client, version, mayEdit }: { retainerId: string; client: string; version: number; mayEdit: boolean }) {
  const zone = useFirmZone();   // QA-613: dates in the firm's zone, never the browser's
  const d = useDecline(retainerId, true);
  return (
    <div data-declined-panel>
      <Notice tone="warn" title={stop(d ? `${client} declined version ${version} on ${day(d.at, zone)}` : `${client} declined version ${version}`)}>
        {d ? d.reason ? <p className="[overflow-wrap:anywhere]">Their reason: <q dir="auto" data-decline-reason className="whitespace-pre-wrap">{d.reason}</q></p> : <p data-no-reason>No reason given.</p> : null}
        {mayEdit ? <p data-next-step>Edit makes version {version + 1} to send again; the declined version stays as it was.</p> : null}   {/* review I1: only to who may edit */}
      </Notice>
    </div>
  );
}

/** The card's line: "Declined on <date>: “reason”" (or "No reason given."). */
export function DeclinedLine({ retainerId }: { retainerId: string }) {
  const zone = useFirmZone();   // QA-613: dates in the firm's zone, never the browser's
  const d = useDecline(retainerId, true);
  if (!d) return null;
  return (
    <span className="basis-full text-text-muted [overflow-wrap:anywhere]" data-declined-line>
      {d.reason ? <>Declined on {day(d.at, zone)}: <q dir="auto" data-decline-reason>{d.reason}</q></> : `${stop(`Declined on ${day(d.at, zone)}`)} No reason given.`}
    </span>
  );
}
