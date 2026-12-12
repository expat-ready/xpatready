// IR-8 (concept product/screens/IR-8/concept.md BR-1 to BR-9, §4 board A, §5): My account › Trust, every signed-in staff
// member. The cards' words ship with the page (claims.ts); only the grey live boxes wait for GET /api/platform/trust/live.
// Verify now (P-937) checks the firm's own audit chain, read-only, at most once a minute. Table names only for Owner and
// Admin (the server decides). Links to the Activity log and to Your data only for holders of their keys (BR-9).
import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Pill } from "@/components/ui/controls";
import { FoldArrow } from "@/components/fold-out";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError } from "../session";
import { CLAIMS, type ClaimCard } from "./claims";
import { AUDIT_READ, EXPORT_LIST, Live, regionWords, time, Verify, WORDS } from "./contract";
import { Banner, CardShell, Lines } from "./parts";
import { HelpTip } from "@/modules/platform/help/help-tip";   // PL-9: the "?" beside this step

const Proof = ({ children, label }: { children: React.ReactNode; label: string }) => (
  <div className="mt-3 rounded-lg bg-surface p-3 text-sm" aria-label={label} role="group" data-trust-proof={label}>{children}</div>
);
const Skeleton = () => <div className="h-10 animate-pulse rounded bg-text/10" aria-hidden data-trust-skeleton />;

function Evidence({ card, link }: { card: ClaimCard; link?: React.ReactNode }) {
  return <p className="mt-auto pt-3 text-xs text-text-muted" data-trust-evidence>{card.evidence} {link} <span data-trust-counsel>{card.counsel}</span></p>;
}

function WallsProof({ live, failed, onAgain, busy }: { live?: Live; failed: boolean; onAgain: () => void; busy: boolean }) {
  const [open, setOpen] = React.useState(false);
  const again = <Button variant="outline" size="sm" busy={busy} onClick={onAgain} data-trust-walls-again>Check again</Button>;
  if (failed || live?.walls === null) return <Proof label="Live check"><p role="status" data-trust-live-failed>{WORDS.liveFailed}</p><div className="mt-2">{again}</div></Proof>;
  if (!live) return <Proof label="Live check"><Skeleton /></Proof>;
  const w = live.walls!, total = w.stillToWall.reduce((a, p) => a + p.count, 0);
  return (
    <Proof label="Live check">
      <p><b>Live check</b> (read {w.cached ? "a moment ago" : "just now"}, <time dateTime={w.probe.readAt}>{time(w.probe.readAt)}</time>): <span data-trust-walled>{WORDS.walledLine(w)}</span></p>
      <p className="mt-1" data-trust-probe={w.probe.ok ? "ok" : "needs-attention"}>{w.probe.ok ? WORDS.wallHolds : <span className="text-text-danger"><Pill tone="danger">Needs attention</Pill> {WORDS.wallNeeds}</span>}</p>
      <div className="mt-2">{again}</div>
      {total > 0 ? (
        <p className="mt-2 text-xs text-text-muted" data-trust-still>{WORDS.stillLine(w.stillToWall)}{" "}
          {w.stillToWallNames ? <button type="button" className="inline-flex items-center gap-1 text-text-link underline" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-trust-see-which><FoldArrow open={open} />{open ? "Hide which" : "See which"}</button> : null}
        </p>) : null}
      {open && w.stillToWallNames ? <ul className="mt-1 font-mono text-xs sm:columns-2" data-trust-still-names>{w.stillToWallNames.map((t) => <li key={t}>{t}</li>)}</ul> : null}
    </Proof>
  );
}

/** Verify now. Its last answer and the wait come from the live read (break m-2, R2-1: a reload or a colleague sees
 *  them too); a press's own answer shows at once, and a refusal (429) re-reads the live state. */
function VerifyProof({ state, readAt, refresh }: { state?: Live["verify"]; readAt: number; refresh: () => void }) {
  const [own, setOwn] = React.useState<{ r: Verify; at: number } | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const m = useMutation({
    mutationFn: async () => Verify.parse(await staffApi("/platform/trust/verify-chain", { method: "POST", json: {} })),
    onSuccess: (r) => setOwn({ r, at: Date.now() }),
    onError: (e) => { if (e instanceof StaffApiError && e.status === 429) refresh(); },
  });
  const fromLive = state && (!own || readAt > own.at) ? { r: state.last, until: state.retryAfter > 0 ? readAt + state.retryAfter * 1000 : 0, running: state.running } : null;
  const result = fromLive ? fromLive.r : own?.r ?? null;
  const until = fromLive ? fromLive.until : own ? own.at + 60_000 : 0, running = !!fromLive?.running && !m.isPending;
  const waitS = Math.max(0, Math.ceil((until - Math.max(now, readAt, own?.at ?? 0)) / 1000));   // the clock ticks only while waiting: never earlier than the last answer
  React.useEffect(() => { if (waitS <= 0 && !running) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [waitS, running]);
  const wait = running ? WORDS.running : waitS > 0 ? WORDS.waitFor(waitS) : null;
  const words = !result ? null : result.result === "no-break" ? WORDS.noBreak(result.linesRead) : result.result === "mismatch" ? WORDS.mismatch(result.fromSeq ?? 0) : result.result === "stopped" ? WORDS.stopped(result.linesRead) : WORDS.sample;
  return (
    <Proof label="Verify now">
      <p aria-live="polite" data-trust-verify-result={result?.result ?? ""}>
        <b>Verify now:</b>{" "}
        {result?.result === "mismatch" ? <Pill tone="danger">Needs attention</Pill> : null}{" "}
        {words ? <>{words} (<time dateTime={result!.checkedAt}>{time(result!.checkedAt)}</time>)</> : "Re-check your firm's own chain from its first line."}
      </p>
      {m.isError && !(m.error instanceof StaffApiError && m.error.status === 429) ? <p className="mt-1 text-text-danger" role="alert" data-trust-verify-failed>We couldn't run the check just now. Try again.</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" busy={m.isPending} disabled={!!wait} onClick={() => m.mutate()} aria-describedby={wait ? "trust-verify-wait" : undefined} data-trust-verify>Verify now</Button>
        {wait ? <span id="trust-verify-wait" className="text-xs text-text-muted" data-trust-verify-wait>{wait}</span> : null}
      </div>
      <p className="mt-2 text-xs text-text-muted">{WORDS.platformCheck}</p>
    </Proof>
  );
}

const RUNNING_REREAD_MS = 3000;

function TrustBody() {
  const me = usePlatformStaff();
  // While the firm's own Verify run is going, re-read every 3 s so its answer and the wait show when it ends (R3-I1).
  const q = useQuery({ queryKey: ["platform", "trust", me.firmId, me.staffId], retry: false, refetchOnWindowFocus: false, gcTime: 0,
    refetchInterval: (query) => (query.state.data?.verify.running ? RUNNING_REREAD_MS : false),
    queryFn: async () => Live.parse(await staffApi("/platform/trust/live")) });
  const live = q.data, failed = q.isError;
  const card = (id: ClaimCard["id"]) => CLAIMS.find((c) => c.id === id)!;
  const canLog = me.keys.includes(AUDIT_READ), canExport = me.keys.includes(EXPORT_LIST);
  return (
    <>
      <div className="flex items-center gap-1"><h1 className="text-2xl font-semibold">{WORDS.title}</h1><HelpTip id="trust" /></div>
      <p className="mb-3 mt-1 text-sm text-text-muted">{WORDS.subtitle}</p>
      <Banner />
      <div className="grid gap-4 lg:grid-cols-2">
        <CardShell card={card("walls")} sentence={card("walls").sentence} id="trust-walls">
          <Lines card={card("walls")} />
          <WallsProof live={live} failed={failed} busy={q.isFetching} onAgain={() => void q.refetch()} />
          <Evidence card={card("walls")} />
        </CardShell>
        <CardShell card={card("canada")} sentence={card("canada").sentence} id="trust-canada">
          <Lines card={card("canada")} />
          <Proof label="This service runs in">
            {failed ? <p>{WORDS.liveFailed}</p> : !live ? <Skeleton /> : live.region.service
              ? <p data-trust-region><b>This service runs in:</b> <span className="font-mono">{regionWords(live.region.service)}</span>{live.region.files ? <> · files <span className="font-mono">{live.region.files}</span></> : null}</p>
              : <p data-trust-region="none">{WORDS.notHosted}</p>}
          </Proof>
          <Evidence card={card("canada")} />
        </CardShell>
        <CardShell card={card("chain")} sentence={card("chain").sentence} id="trust-chain">
          <Lines card={card("chain")} />
          <VerifyProof state={live?.verify} readAt={q.dataUpdatedAt} refresh={() => void q.refetch()} />
          <Evidence card={card("chain")} link={canLog ? <Link className="text-text-link underline" to="/platform/activity-log" data-trust-link="activity-log">Open the activity log</Link> : null} />
        </CardShell>
        <CardShell card={card("signin")} sentence={card("signin").sentence} id="trust-signin">
          <Lines card={card("signin")} />
          <Proof label="Your firm">{failed ? <p>{WORDS.liveFailed}</p> : !live ? <Skeleton /> : <p data-trust-signed-in><b>Your firm:</b> {WORDS.signedIn(live.signIn.signedInLast7Days)}</p>}</Proof>
          <Evidence card={card("signin")} />
        </CardShell>
        <CardShell card={card("data")} sentence={card("data").sentence} id="trust-data">
          <Lines card={card("data")} />
          <Evidence card={card("data")} link={canExport ? <Link className="text-text-link underline" to="/platform/your-data/export" data-trust-link="export">Open Your data export</Link> : null} />
        </CardShell>
      </div>
    </>
  );
}

export function TrustPage() {
  React.useEffect(() => { document.title = "Trust · ExpatReady"; }, []);
  return <PlatformFrame crumbs={[{ label: "Trust" }]}><div className="mx-auto max-w-6xl" data-trust-page><TrustBody /></div></PlatformFrame>;
}
