// FO-7s2 part 1 (concept screens/fo-7s-money/concept-settings.md "Card payments"; AG-16-14 to -18, AG-6-49): the Card payments
// section of Getting paid. The Owner (agent/payment-rail:connect) reads FO-7c's status in words with one next step; the button
// asks for step-up first ("Confirm it's you") and then opens Stripe's hosted set-up page. Anyone else sees "Only the Owner
// manages card payments" and no button (FO-7c answers them 403). Their "Card payments: on / off" line needs a read no route
// answers yet: challenge.md, build discovery FO-7s2-1 (PR Question 2).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Button, Notice } from "@/components/ui/controls";
import { usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { ConfirmItsYou, staffChange, takeWaiting } from "@/modules/platform/staff/step-up";
import { Account, ACCOUNT_PATH, backWords, CHECK_PATH, checkable, CONNECT_KEY, GETTING_PAID_HOME, Onboarding, ONBOARDING_PATH, READ_FAILED, refusalWords, safeStripeUrl, said } from "./contract";

const WAIT_ID = "card-payments";   // the change kept across "Confirm it's you" (one per page, never a person's id)
/** Review round 2 (break M1): the shared dialog keeps the change only after its own first read, so a Cancel pressed before
 *  that finds nothing to drop. The cancel is remembered here instead (module state survives the remount after the new
 *  sign-in), set by Cancel or Escape and cleared only when a new "Confirm it's you" opens. */
let cancelled = false;
/** Break round 2 m8: after a Cancel while a slow sign-in still runs, the remount puts focus back on the button. */
let refocusAt = 0;
/** A refused check in words: a server with no Stripe settings says so (breaker Nit 2); anything else the read-failed words. */
const checkWords = (e: unknown) => e instanceof StaffApiError && e.problem.code === "PAYMENT_ACCOUNT_NOT_SET_UP" ? refusalWords(e.status, e.problem.code) : READ_FAILED;

export function CardPaymentsSection({ go = (u: string) => window.location.assign(u) }: { /** test seam: where the browser goes */ go?: (url: string) => void }) {
  const me = usePlatformStaff(), token = useStaffToken(), owner = me.keys.includes(CONNECT_KEY);
  // The back-from-Stripe word is read once, then dropped from the address, so a reload never shows it again (break m1).
  const [params, setParams] = useSearchParams(), [backParam] = React.useState(() => params.get("account"));
  React.useEffect(() => { if (params.has("account")) { const n = new URLSearchParams(params); n.delete("account"); setParams(n, { replace: true }); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const [refocus, setRefocus] = React.useState<{ to: "refused" | "button" | "words"; n: number }>({ to: "button", n: 0 });
  const [ask, setAsk] = React.useState<React.ComponentProps<typeof ConfirmItsYou>["ask"]>(null);
  const inFlight = React.useRef(false), button = React.useRef<HTMLButtonElement>(null), refused = React.useRef<HTMLDivElement>(null);
  // FO-7c part 5: back from Stripe (`?account=return`), the first read asks Stripe through FO-7c's check (one read, so no
  // older GET answer can land after it); a refused check falls back to the stored status with the read-failed words.
  const checkFirst = React.useRef(backParam === "return"), [checkError, setCheckError] = React.useState<string | null>(null), [checking, setChecking] = React.useState(false);
  const key = ["fo", "money", "payment-account", token], qc = useQueryClient();
  const q = useQuery({ queryKey: key, enabled: !!token && owner, retry: false, queryFn: async () => {
    if (checkFirst.current) {
      checkFirst.current = false;
      try { return Account.parse(await staffApi(CHECK_PATH, { method: "POST", json: {} })); } catch (e) { setCheckError(checkWords(e)); }
    }
    return Account.parse(await staffApi(ACCOUNT_PATH));
  } });
  /** "Check again": one read from Stripe at a time; its answer replaces the shown status, a line says it was checked (the
   *  same state changes nothing else: breaker Minor 2), and focus goes to the status words, which the button may have left
   *  (review N1, breaker Minor 3). */
  const [checked, setChecked] = React.useState(false), statusWords = React.useRef<HTMLParagraphElement>(null);
  const checkAgain = async () => {
    if (checking) return;
    setChecking(true); setCheckError(null); setChecked(false);
    try { qc.setQueryData(key, Account.parse(await staffApi(CHECK_PATH, { method: "POST", json: {} }))); setChecked(true); } catch (e) { setCheckError(checkWords(e)); }
    finally { setChecking(false); setRefocus((n) => ({ to: "words", n: n.n + 1 })); }   // QA930-FOCUS-REST: after the render, as Connect
  };

  const connect = async () => {
    if (inFlight.current) return;   // one Connect at a time, however fast the clicks (break m7)
    inFlight.current = true; setBusy(true); setError(null);
    let left = false, said: string | null = null;
    try {
      const r = Onboarding.parse(await staffChange(ONBOARDING_PATH, {}));
      if (safeStripeUrl(r.url)) { left = true; go(r.url); } else said = "Stripe's set-up page could not be opened. Nothing was changed. Please try again.";
    } catch (e) {
      if (e instanceof StaffApiError && e.problem.code === "STEP_UP_REQUIRED") { cancelled = false; refocusAt = 0; setAsk({ staffId: WAIT_ID, path: ONBOARDING_PATH, json: {}, method: "POST", what: "", need: "connect card payments", detail: "Stripe's set-up page opens after you sign in." }); return; }
      said = e instanceof StaffApiError ? refusalWords(e.status, e.problem.code) : "Could not reach Stripe now. Nothing was changed. Please try again.";
    } finally {
      inFlight.current = false; setBusy(false);
      // Focus never drops to the page (review m2, break m5): to the refusal's words, else back to the button.
      if (!left) { setError(said); setRefocus((n) => ({ to: said ? "refused" : "button", n: n.n + 1 })); }
    }
  };
  // QA-930: focus moves once React has drawn the refusal (a frame scheduled before that render found no box to focus).
  // QA930-FOCUS-REST: Check again's status words move the same way (its frame could run before the answer was drawn).
  React.useLayoutEffect(() => { if (refocus.n) ({ refused: refused.current, button: button.current, words: statusWords.current })[refocus.to]?.focus(); }, [refocus]);
  // Back from "Confirm it's you": the kept Connect is sent once more under the new sign-in, only on this page.
  React.useEffect(() => {
    if (takeWaiting(WAIT_ID) && owner && !cancelled && window.location.pathname === GETTING_PAID_HOME) void connect();
    // Break round 2 M1(a): leaving this page by any way (Back, a link) while "Confirm it's you" is open is a cancel too; the
    // remount after the new sign-in keeps the address, so it is not.
    return () => { if (window.location.pathname !== GETTING_PAID_HOME) { cancelled = true; takeWaiting(WAIT_ID); } };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening
  const mountedAt = React.useRef(Date.now());
  React.useEffect(() => { if (refocusAt && mountedAt.current >= refocusAt && Date.now() - refocusAt < 60_000 && button.current) { refocusAt = 0; button.current.focus(); } });
  // QA930-FOCUS-REST review round 1 (Important): this one stays a frame later on purpose. The button is already drawn; the
  // wait is for the dialog's focus trap to let go (focused at once, the trap pulls it back and the page is left with it).
  /** Cancel or Escape drops the kept Connect, even while the sign-in again is still on its way (break M1). */
  const closeAsk = () => { cancelled = true; refocusAt = Date.now(); takeWaiting(WAIT_ID); setAsk(null); requestAnimationFrame(() => button.current?.focus()); };

  const head = <h2 id="card-payments" className="text-lg font-semibold">Card payments</h2>;
  if (!owner) return (
    <section aria-labelledby="card-payments" className="flex flex-col gap-2 rounded-xl border border-border p-4" data-card-payments="read-only">
      {head}<p className="text-sm text-text-muted" data-card-words>Only the Owner manages card payments.</p>
    </section>
  );
  // Breaker Nit 1: a failed check on the return shows its words alone, never with "Stripe now checks your details".
  const a = q.data, s = a ? said(a) : null, back = a && s && !checkError ? backWords(backParam, { step: s.step, status: a.status }) : null;
  return (
    <section aria-labelledby="card-payments" className="flex flex-col gap-3 rounded-xl border border-border p-4" data-card-payments={a?.status ?? (q.isError ? "error" : "loading")}>
      {head}
      {back ? <Notice tone="info" title="Stripe"><span data-card-back>{back}</span></Notice> : null}
      {q.isError ? <Notice tone="danger" title="Could not load card payments" action={<Button size="sm" variant="outline" onClick={() => void q.refetch()} data-card-retry>Try again</Button>}><span data-card-error>{READ_FAILED}</span></Notice>
        : !a || !s ? <p role="status" className="text-sm text-text-muted">Loading card payments…</p>
          : (
            <>
              <p ref={statusWords} tabIndex={-1} className={`outline-none ${s.tone === "danger" ? "text-sm font-medium text-danger" : "text-sm"}`} role={s.broken ? "alert" : undefined} data-card-words>{s.words}</p>
              {s.broken && a.status !== "PENDING" ? <p className="text-sm text-text-muted">Until you reconnect, clients see your payment details instead of a card button.</p> : null}
              {s.step || checkable(a.status) ? <div className="flex flex-wrap gap-2">
                {s.step ? <Button ref={button} busy={busy} onClick={() => void connect()} data-card-step>{s.step}</Button> : null}
                {checkable(a.status) ? <Button variant="outline" busy={checking} onClick={() => void checkAgain()} data-card-check>Check again</Button> : null}
              </div> : null}
              {checkError ? <p role="alert" className="text-sm text-danger" data-card-check-error>{checkError}</p> : null}
              <p role="status" className="text-sm text-text-muted" data-card-checked>{checked && !checkError ? `Checked with Stripe just now. ${s.words}` : ""}</p>
            </>
          )}
      {error ? <div ref={refused} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Not connected"><span data-card-refused>{error}</span></Notice></div> : null}
      <ConfirmItsYou ask={ask} onClose={closeAsk} />
    </section>
  );
}
