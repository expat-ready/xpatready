// FO-6ds addendum r154 part 1 (screens/FO-6ds/concept-addendum-r154-draft.md r2, approved by Lead 39 on #3220, confirmed
// by Lead 42; R1.54 W3 and W6; QA-888; row FO-5s's W6):
//   S1 `FirmSignCard`: on the retainer page in Client signed, the retainer's representative ticks the door's own consent
//      words and signs last for the firm in a frame (FO-6 part 4c's `POST retainers/:id/firm-signing-link`; the stand-in
//      page on a copy, the provider's embedded page on the Mac). Anyone else reads who signs next (A-1). The frame closes
//      as soon as the firm signer's signature is recorded (A-4, challenge M1); a reload in that gap shows no button.
//   S2 `SignedFiles`: "Signed copy" and "Evidence" of an e-signed retainer (FO-6 part 4d's download link, #3536; B-1, B-2).
// The API stays the guard (firm-link.ts, e-signed-files.ts); every refusal is said in its own words (A-5). Live AI off; no
// vendor call here. Legal points (consent to sign electronically, evidence): Unconfirmed: no counsel.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Notice } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { can } from "../sales/contract";
import { useStaff } from "../sales/sales-frame";
import { staffApi, StaffApiError, staffToken } from "../sales/session";
import { CONSENT_TEXT, CONSENT_TEXT_VERSION, R_KEY, SigningState, type Retainer } from "./contract";
import { NewTabLink } from "@/components/new-tab-link";
import { dateWords, LOADING_TIME } from "@/lib/format";
import { useFirmZone } from "@/lib/firm-zone";

const POLL_MS = 10_000, POLL_MAX_MS = 60_000;   // A-4: every 10 s while it waits, doubling on a failure, at most a minute
const RENEW_BEFORE_MS = 30_000;                  // A-3: a fresh link 30 s before the frame's link ends, while it has not loaded
/** QA-613: through the one formatter (lib/format.ts), in the firm's zone; "…" while the zone loads. */
const day = (iso: string | null | undefined, zone: string | null) => (!iso ? "" : zone ? dateWords(iso, zone) : LOADING_TIME);
const LOST = "We could not open the signing page. Try again.";
const WORDING = "The consent wording changed. Open the agreement again to read it.";
/** A-5 (challenge m2): the API's LINK_LOST says "Send it again", which a Client signed retainer cannot do; this page offers
 *  Withdraw and Signed offline instead (review round 1, finding 1). */
const LINK_LOST = "The signing provider no longer has this agreement, so it cannot be signed here. Withdraw it, or record it as signed offline.";
/** Refusals after which the retainer and its signing state are read again and the box is unticked (no dead button). */
const RELOAD = ["CHANGED", "SIGNED_ALREADY", "NO_LIVE_REQUEST", "CLIENTS_FIRST", "NOT_THE_REPRESENTATIVE", "LINK_ENDED", "LINK_LOST"];

/** The retainer's staff signing state; while `poll` holds for the last answer it is read again every 10 s (doubling after a
 *  failure, at most a minute) while the page is shown (react-query pauses in a hidden tab). */
function useSigningState(retainerId: string, enabled: boolean, poll: (s: SigningState | undefined) => boolean) {
  const fails = React.useRef(0);
  return useQuery({
    enabled, retry: false, queryKey: ["fo", "retainers", retainerId, "signing-state"],
    queryFn: async () => {
      try { const s = SigningState.parse(await staffApi(`/front-office/retainers/${encodeURIComponent(retainerId)}/signing`)); fails.current = 0; return s; }
      catch (e) { fails.current += 1; throw e; }
    },
    refetchInterval: (q) => (poll(q.state.data) ? Math.min(POLL_MS * 2 ** fails.current, POLL_MAX_MS) : false),
  });
}
const firmOf = (s: SigningState | undefined) => s?.signers.find((x) => x.role === "FIRM");
const lastSigned = (s: SigningState) => s.signers.map((x) => x.signedAt ?? "").sort().at(-1) || null;

type Frame = { url: string; expiresAt: string };
/** A request in one of these has ended: the page reads the retainer again and no frame stays open (breaker m1). */
const ENDED = ["SIGNED", "CANCELLED", "EXPIRED", "DECLINED"];
type Phase = "ready" | "opening" | "frame";

/** S1: the "Sign for the firm" card. Rendered for a retainer in Client signed or Signed; it shows nothing on Signed unless
 *  this person has just signed here (then the success line, A-4). */
export function FirmSignCard({ r, client, repName, onChanged }: { r: Retainer; client: string; repName: string; onChanged: () => Promise<unknown> }) {
  const zone = useFirmZone();   // QA-613: dates in the firm's zone, never the browser's
  const me = useStaff(), qc = useQueryClient();
  const clientSigned = r.status === "CLIENT_SIGNED";
  const [phase, setPhase] = React.useState<Phase>("ready"), [agree, setAgree] = React.useState(false);
  const [frame, setFrame] = React.useState<Frame | null>(null), [loaded, setLoaded] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const mine = r.representativeStaffId === me.staffId;
  // Read again while the retainer is Client signed and its request has not ended, for every viewer (the frame open or not,
  // a signature in another tab, the filing gap after a reload; breaker m1, m2): 6 reads a minute, only while the tab shows.
  const state = useSigningState(r.id, clientSigned, (s) => clientSigned && !ENDED.includes(s?.status ?? ""));
  const firm = firmOf(state.data), firmSigned = !!firm?.signedAt, ended = ENDED.includes(state.data?.status ?? "");
  // A-4 (M1): the frame closes as soon as the firm signer's signature is recorded ("You signed. Filing…"); a person who had
  // it open when that happened sees the success line once the retainer reads Signed.
  const framed = phase === "frame" && !!frame && !firmSigned && !ended, justSigned = phase === "frame";
  const rep = firm?.name || repName || "the representative";
  const id = React.useId(), heading = React.useRef<HTMLHeadingElement>(null), signedNote = React.useRef<HTMLDivElement>(null);

  const open = React.useCallback(async (renew = false) => {
    if (!renew) { setPhase("opening"); setError(null); }
    try {
      const l = await staffApi<Frame>(`/front-office/retainers/${encodeURIComponent(r.id)}/firm-signing-link`, { method: "POST", json: { consent: true, consentTextVersion: CONSENT_TEXT_VERSION } });
      setFrame(l); setLoaded(false); setPhase("frame");
    } catch (e) {
      setFrame(null); setPhase("ready");
      if (!(e instanceof StaffApiError)) return setError(LOST);
      const code = e.problem.code ?? "";
      if (code === "CONSENT_CHANGED" || e.field("consentTextVersion")) { setAgree(false); setError(WORDING); void onChanged(); return; }
      setError(e.status >= 500 ? LOST : code === "LINK_LOST" ? LINK_LOST : e.message);
      if (RELOAD.includes(code)) { setAgree(false); void onChanged(); void qc.invalidateQueries({ queryKey: ["fo", "retainers", r.id, "signing-state"] }); }
    }
  }, [r.id, onChanged, qc]);
  // Once the request has ended (Signed, or withdrawn, expired, declined meanwhile), the retainer is read again.
  React.useEffect(() => { if (clientSigned && ended) void onChanged(); }, [clientSigned, ended, state.data, onChanged]);
  // Breaker m4: the frame closing moves the focus to the card's heading, then to the success line once it shows.
  React.useEffect(() => { if (phase === "frame" && (firmSigned || ended)) heading.current?.focus(); }, [phase, firmSigned, ended]);
  React.useEffect(() => { if (r.status === "SIGNED" && justSigned) signedNote.current?.focus(); }, [r.status, justSigned]);
  // A-3: a fresh link 30 s before this one ends, only while the frame has not loaded (a swap mid-signing is Unverified).
  React.useEffect(() => {
    if (!framed || loaded || !frame) return;
    const left = new Date(frame.expiresAt).getTime() - Date.now() - RENEW_BEFORE_MS;
    if (!Number.isFinite(left)) return;
    const t = window.setTimeout(() => void open(true), Math.max(left, 1_000));
    return () => window.clearTimeout(t);
  }, [framed, loaded, frame, open]);
  const cancel = () => { setFrame(null); setPhase("ready"); heading.current?.focus(); };

  if (r.status === "SIGNED") return justSigned ? <div ref={signedNote} tabIndex={-1} className="outline-none" data-firm-signed><Notice tone="ok" title={`Signed. The signed copy is filed on ${client}.`} /></div> : null;
  if (!clientSigned) return null;
  const clientAt = state.data?.signers.filter((x) => x.role === "CLIENT").map((x) => x.signedAt ?? "").sort().at(-1);
  return (
    <section aria-labelledby={`${id}-h`} data-firm-sign className="rounded-xl border border-border bg-surface-raised p-4">
      <h2 id={`${id}-h`} ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">Sign for the firm</h2>
      {state.isPending ? <p className="mt-2 text-sm text-text-muted" data-loading>Loading who has signed…</p>
        : state.isError && !state.data ? <div className="mt-2 flex flex-wrap items-center gap-3 text-sm"><span className="text-text-muted">Could not load who has signed.</span><Button variant="link" size="sm" onClick={() => void state.refetch()}>Try again</Button></div>
          : firmSigned ? <p className="mt-2 text-sm" role="status" data-filing>{justSigned || mine ? "You signed. Filing the signed copy…" : `${rep} signed. Filing the signed copy…`}</p>
            : !mine ? <p className="mt-2 text-sm" data-waiting-firm>Waiting for {rep} to sign for the firm.</p>
              : (
                <div className="mt-2 flex flex-col gap-3">
                  <p className="text-sm">{client} signed{clientAt ? ` on ${day(clientAt, zone)}` : ""}. You sign last, as the representative.</p>
                  {error ? <Notice tone="danger" title={error} /> : null}
                  {framed ? (
                    <>
                      {!loaded ? <p className="text-sm text-text-muted" role="status" data-frame-loading>Loading the signing page…</p> : null}
                      <iframe src={frame.url} title="Signing page" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} className="h-[70vh] min-h-96 w-full rounded-lg border border-border bg-white" data-firm-frame />
                      <div className="flex flex-wrap items-center gap-3">
                        <Button variant="ghost" size="sm" className="max-sm:min-h-11" onClick={cancel}>Cancel</Button>
                        <NewTabLink href={frame.url} said reason="outside site: the e-signature provider's signing page" className="inline-flex items-center text-sm max-sm:min-h-11">Open the signing page in a new tab</NewTabLink>
                        <span className="text-xs text-text-muted">This page updates when your signature is recorded.</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-start gap-3">
                        <input id={`${id}-agree`} type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError(null); }} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary,#0b5fa5)]" />
                        <label htmlFor={`${id}-agree`} className="text-sm">{CONSENT_TEXT}</label>
                      </div>
                      <div><Button className="max-sm:min-h-11" disabled={!agree} busy={phase === "opening"} onClick={() => { if (agree) void open(); }} data-sign-for-firm>{phase === "opening" ? "Opening the signing page…" : "Sign for the firm"}</Button></div>
                    </>
                  )}
                </div>
              )}
    </section>
  );
}

/** Whether a Signed retainer's signing state is still being read for SignedFiles (the same query): the card waits for it, so
 *  the status line and the two buttons appear together, never the buttons a moment later (no layout shift; J-54 W6). */
export function useSignedFilesPending(retainerId: string | undefined, signed: boolean): boolean {
  const me = useStaff(), on = signed && !!retainerId && can(me, R_KEY.download);
  const state = useSigningState(retainerId ?? "", on, () => false);
  return on && state.isPending;
}

/** S2: "Signed copy" and "Evidence" of a retainer signed electronically by everyone, for a person with
 *  agent/retainer:download (B-1). `line` adds "Signed by <client> and <representative> on <date>." (the card). */
export function SignedFiles({ retainerId, client, line = false }: { retainerId: string; client: string; line?: boolean }) {
  const zone = useFirmZone();   // QA-613: dates in the firm's zone, never the browser's
  const me = useStaff(), toast = useToast();
  const mayDownload = can(me, R_KEY.download);
  const state = useSigningState(retainerId, mayDownload, () => false);
  const [busy, setBusy] = React.useState<"signed" | "evidence" | null>(null);
  if (mayDownload && state.isError && !state.data) {   // UXL-12 (review round 1, nit 5): the read failed, said with a retry
    return <span className="flex flex-wrap items-center gap-2 text-text-muted" data-signed-files-error>Could not load the signed copy.<Button variant="link" size="sm" onClick={() => void state.refetch()}>Try again</Button></span>;
  }
  if (!mayDownload || !state.data || state.data.status !== "SIGNED" || !state.data.evidence) return null;
  const s = state.data, rep = firmOf(s)?.name ?? "the representative";
  const get = async (file: "signed" | "evidence") => {
    setBusy(file);
    try {
      const l = await staffApi<{ url: string }>(`/front-office/retainers/${encodeURIComponent(retainerId)}/download-link`, { method: "POST", json: { file } });
      const res = await fetch(l.url, { headers: { authorization: `Bearer ${staffToken()}` } });
      if (res.status === 410) throw new Error("This download link has expired. Try again.");
      if (!res.ok) throw new Error("Could not download the file. Please try again.");
      const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = file === "signed" ? `${client} retainer (signed).pdf` : `${client} retainer (signing evidence).pdf`; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) {
      // Breaker m3: a lost connection (fetch's TypeError, "Failed to fetch") is said in our words, never the browser's.
      toast.push({ tone: "danger", text: e instanceof StaffApiError ? e.message : e instanceof Error && !(e instanceof TypeError) && e.message ? e.message : "Could not download the file. Please try again." });
    } finally { setBusy(null); }
  };
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 max-sm:basis-full max-sm:flex-col max-sm:items-start" data-signed-files>
      {line ? <span data-signed-line>Signed by {client} and {rep} on {day(lastSigned(s), zone)}.</span> : null}
      <Button variant="link" size="sm" className="max-sm:min-h-11" busy={busy === "signed"} aria-label={`Download the signed copy of ${client}'s retainer`} onClick={() => void get("signed")}>Signed copy</Button>
      <Button variant="link" size="sm" className="max-sm:min-h-11" busy={busy === "evidence"} aria-label={`Download the signing evidence (audit trail) of ${client}'s retainer`} title="Who signed, when and how, from the signing provider." onClick={() => void get("evidence")}>Evidence</Button>
    </span>
  );
}
