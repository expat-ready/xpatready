// IR-8 (concept product/screens/IR-8/concept.md BR-1 to BR-9, §4 board A, §5): My account › Trust, every signed-in staff
// member. The cards' words ship with the page (claims.ts); only the grey live boxes wait for GET /api/platform/trust/live.
// Verify now (P-937) checks the firm's own audit chain, read-only, at most once a minute. Table names only for Owner and
// Admin (the server decides). Links to the Activity log and to Your data only for holders of their keys (BR-9).
import * as React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button, Pill } from "@/components/ui/controls";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError } from "../session";
import { CLAIMS, type ClaimCard } from "./claims";
import { AUDIT_READ, EXPORT_LIST, Live, regionWords, time, Verify, WORDS } from "./contract";
import { Banner, CardShell, Lines } from "./parts";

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
  if (failed) return <Proof label="Live check"><p role="status" data-trust-live-failed>{WORDS.liveFailed}</p><div className="mt-2">{again}</div></Proof>;
  if (!live) return <Proof label="Live check"><Skeleton /></Proof>;
  const w = live.walls, total = w.stillToWall.reduce((a, p) => a + p.count, 0);
  return (
    <Proof label="Live check">
      <p><b>Live check</b> (read {w.cached ? "a moment ago" : "just now"}, <time dateTime={w.probe.readAt}>{time(w.probe.readAt)}</time>): <span data-trust-walled>{WORDS.walledLine(w)}</span></p>
      <p className="mt-1" data-trust-probe={w.probe.ok ? "ok" : "needs-attention"}>{w.probe.ok ? WORDS.wallHolds : <span className="text-text-danger"><Pill tone="danger">Needs attention</Pill> {WORDS.wallNeeds}</span>}</p>
      <div className="mt-2">{again}</div>
      {total > 0 ? (
        <p className="mt-2 text-xs text-text-muted" data-trust-still>{WORDS.stillLine(w.stillToWall)}{" "}
          {w.stillToWallNames ? <button type="button" className="text-text-link underline" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-trust-see-which>{open ? "Hide which" : "See which"}</button> : null}
        </p>) : null}
      {open && w.stillToWallNames ? <ul className="mt-1 font-mono text-xs sm:columns-2" data-trust-still-names>{w.stillToWallNames.map((t) => <li key={t}>{t}</li>)}</ul> : null}
    </Proof>
  );
}

function VerifyProof() {
  const [result, setResult] = React.useState<Verify | null>(null);
  const [wait, setWait] = React.useState<{ text: string; until: number } | null>(null);
  const [, tick] = React.useState(0);
  React.useEffect(() => { if (!wait) return; const t = setInterval(() => { if (Date.now() >= wait.until) setWait(null); else tick((x) => x + 1); }, 1000); return () => clearInterval(t); }, [wait]);
  const m = useMutation({
    mutationFn: async () => Verify.parse(await staffApi("/platform/trust/verify-chain", { method: "POST", json: {} })),
    onSuccess: (r) => { setResult(r); setWait({ text: "Checked just now. You can check again in a minute.", until: Date.now() + 60_000 }); },
    onError: (e) => {
      if (!(e instanceof StaffApiError && e.status === 429)) return;
      const p = e.problem as { retryAfter?: number; last?: unknown }, last = Verify.safeParse(p.last);
      if (last.success) setResult(last.data);   // break m-2: the firm's last answer, shown again
      setWait({ text: e.message, until: Date.now() + Number(p.retryAfter ?? 60) * 1000 });
    },
  });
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
        {wait ? <span id="trust-verify-wait" className="text-xs text-text-muted" data-trust-verify-wait>{wait.text}</span> : null}
      </div>
      <p className="mt-2 text-xs text-text-muted">{WORDS.platformCheck}</p>
    </Proof>
  );
}

function TrustBody() {
  const me = usePlatformStaff();
  const q = useQuery({ queryKey: ["platform", "trust", me.firmId, me.staffId], retry: false, refetchOnWindowFocus: false, gcTime: 0, queryFn: async () => Live.parse(await staffApi("/platform/trust/live")) });
  const live = q.data, failed = q.isError;
  const card = (id: ClaimCard["id"]) => CLAIMS.find((c) => c.id === id)!;
  const canLog = me.keys.includes(AUDIT_READ), canExport = me.keys.includes(EXPORT_LIST);
  return (
    <>
      <h1 className="text-2xl font-semibold">{WORDS.title}</h1>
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
          <VerifyProof />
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
  React.useEffect(() => { document.title = "Trust · Expat Ready"; }, []);
  return <PlatformFrame crumbs={[{ label: "Trust" }]}><div className="mx-auto max-w-6xl" data-trust-page><TrustBody /></div></PlatformFrame>;
}
