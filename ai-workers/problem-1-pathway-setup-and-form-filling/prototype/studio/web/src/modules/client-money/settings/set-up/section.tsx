// L-60 (R1.60; concept screens/fo-7s-money/concept-settings.md, Getting paid; the state with no settings is not in the concept:
// PR Question 1): until the firm's payment settings are saved, Getting paid opens with "Set up payments". The Owner saves
// them with one button (step-up first: "Confirm it's you", the shared dialog, as Card payments does); anyone else reads that
// the Owner has not done it yet. Once saved this section says so once and the Trust section (the Owner's question) follows.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Notice } from "@/components/ui/controls";
import { usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { ConfirmItsYou, staffChange, takeWaiting } from "@/modules/platform/staff/step-up";
import { GETTING_PAID_HOME } from "../card-payments/contract";
import { PaymentSettings, SET_UP, SETTINGS_PATH, SetUpDone, WORDS } from "./contract";

const WAIT_ID = "payment-settings";   // the change kept across "Confirm it's you" (one per page, never a person's id)
/** A Cancel survives the remount after a sign-in again (module state), as Card payments keeps it. */
let cancelled = false;

/** The one read of whether the firm's payment settings are saved; under ["fo", "money"], so a money write reads it again. */
export function usePaymentSettings() {
  const token = useStaffToken();
  return useQuery({ queryKey: ["fo", "money", "payment-settings", token], enabled: !!token, retry: false, staleTime: 30_000,
    queryFn: async () => PaymentSettings.parse(await staffApi(SETTINGS_PATH)) });
}

export function PaymentsSetUpSection() {
  const me = usePlatformStaff(), owner = me.roles.includes("OWNER"), qc = useQueryClient(), q = usePaymentSettings();
  const [busy, setBusy] = React.useState(false), [problem, setProblem] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState<string | null>(null);
  const [ask, setAsk] = React.useState<React.ComponentProps<typeof ConfirmItsYou>["ask"]>(null);
  const sending = React.useRef(false), button = React.useRef<HTMLButtonElement>(null), box = React.useRef<HTMLDivElement>(null);

  const setUp = async () => {
    if (sending.current) return;   // one save however fast the clicks
    sending.current = true; setBusy(true); setProblem(null);
    try {
      const r = SetUpDone.parse(await staffChange(SETTINGS_PATH, SET_UP));
      setSaid(r.created ? WORDS.done : WORDS.already);
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
      requestAnimationFrame(() => box.current?.focus());
    } catch (e) {
      if (e instanceof StaffApiError && e.problem.code === "STEP_UP_REQUIRED") { cancelled = false; setAsk({ staffId: WAIT_ID, path: SETTINGS_PATH, json: SET_UP, method: "POST", what: "", need: "set up payments", detail: "Your payment settings are saved after you sign in." }); return; }
      setProblem(e instanceof StaffApiError ? e.message : WORDS.failed);
    } finally { sending.current = false; setBusy(false); }
  };
  // Back from "Confirm it's you": the kept set-up is sent once more under the new sign-in, only on this page.
  React.useEffect(() => {
    if (takeWaiting(WAIT_ID) && owner && !cancelled && window.location.pathname === GETTING_PAID_HOME) queueMicrotask(() => void setUp());
    return () => { if (window.location.pathname !== GETTING_PAID_HOME) { cancelled = true; takeWaiting(WAIT_ID); } };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening
  const closeAsk = () => { cancelled = true; takeWaiting(WAIT_ID); setAsk(null); requestAnimationFrame(() => button.current?.focus()); };

  if (said) return <div ref={box} tabIndex={-1} className="outline-none" data-settings-saved><Notice tone="ok" title="Saved">{said}</Notice></div>;
  if (q.isError) return <Notice tone="danger" title="Could not load your payment settings" action={<Button size="sm" variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>Please try again.</Notice>;
  if (!q.data || q.data.saved) return null;
  return (
    <section aria-labelledby="payments-set-up" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" data-payments-set-up={owner ? "owner" : "read-only"}>
      <h2 id="payments-set-up" className="text-lg font-semibold">{WORDS.title}</h2>
      <p className="text-sm text-text-muted" data-set-up-words>{owner ? WORDS.owner : WORDS.others}</p>
      {problem ? <Notice tone="danger" title="Not saved"><span data-set-up-problem>{problem}</span></Notice> : null}
      {owner ? <div><Button ref={button} className="max-sm:h-11" busy={busy} disabled={busy} onClick={() => void setUp()} data-set-up-payments>{WORDS.button}</Button></div> : null}
      <ConfirmItsYou ask={ask} onClose={closeAsk} />
    </section>
  );
}
