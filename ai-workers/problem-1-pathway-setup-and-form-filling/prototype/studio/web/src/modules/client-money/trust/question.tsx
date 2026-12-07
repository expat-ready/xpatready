// FO-7s3a part 2 (R1.58; concept screens/fo-7s-money/concept-trust.md (f); AG-6-59 r1-r2, r5-r8; FO-7t's `GET`/`PUT
// …/money/trust/answer`): the Owner's trust question, asked once, inline, at the top of the Money area while the answer is
// Unanswered. Words from AG-6-59 r2, word for word, and no regulator named. Only the Owner sees it (the route refuses anyone
// else, r8); every other staff member sees nothing here (BR-1: no trust word while Unanswered; the question's own lines are
// the declared exception, Owner only, Q3). Getting paid shows the same question at any time once FO-7s1 part 3 builds that page
// (one line of its own there). `useTrustAnswer` is the one read of the answer: any staff member may read it (the route is
// @AnyStaff), and Record payment shows "Received into" only while it is Yes (AG-6-69).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button, Notice } from "@/components/ui/controls";
import { usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { TrustAnswer, TrustAnswered } from "./contract";

export const TRUST_ANSWER_PATH = "/front-office/money/trust/answer";
/** Under ["fo", "money"], so every money write that invalidates that key reads the answer again. */
export function useTrustAnswer(enabled = true) {
  const token = useStaffToken();
  return useQuery({ queryKey: ["fo", "money", "trust", "answer", token], enabled: !!token && enabled, retry: false, staleTime: 30_000,
    queryFn: async () => TrustAnswer.parse(await staffApi(TRUST_ANSWER_PATH)) });
}

/** The inline question: rendered only for the Owner while the answer is Unanswered; nothing at all otherwise. */
export function TrustQuestion() {
  const me = usePlatformStaff(), owner = me.roles.includes("OWNER"), qc = useQueryClient();
  const q = useTrustAnswer(owner);
  const [busy, setBusy] = React.useState<"YES" | "NO" | null>(null), [problem, setProblem] = React.useState<string | null>(null);
  const [notSetUp, setNotSetUp] = React.useState(false);   // L-60: the firm's payment settings are not saved: a link to set them up
  // `message`: the API's own words, e.g. after No with money held, "CAD 600.00 is held for 1 case. Trust screens stay visible
  // until it is settled." (AG-6-59 r6; break M2). `already`: someone answered in another tab or session first.
  const [said, setSaid] = React.useState<{ answer: "YES" | "NO"; message: string | null; already: boolean } | null>(null);
  const box = React.useRef<HTMLDivElement>(null), sending = React.useRef(false);   // break n1: one save per click, also two clicks in one tick
  if (!owner) return null;
  if (said) {
    return (
      <div ref={box} tabIndex={-1} className="outline-none" data-trust-saved={said.answer}>
        <Notice tone={said.already ? "info" : "ok"} title={said.already ? "Already answered" : "Saved"}>
          {said.already ? "This was answered elsewhere just now, so nothing was changed. " : null}
          {said.answer === "YES" ? "Your firm holds client money in a trust account. Trust is in the Money menu." : "Your firm bills after the work."}
          {said.message ? <span className="mt-1 block" data-trust-message>{said.message}</span> : null}
        </Notice>
      </div>
    );
  }
  if (q.data?.answer !== "UNANSWERED") return null;
  const answer = async (a: "YES" | "NO") => {
    if (sending.current) return;
    sending.current = true; setBusy(a); setProblem(null); setNotSetUp(false);
    try {
      // Break M2: a page left open may be out of date; the answer is read again first, and a firm already answered is never
      // switched from here (the route takes no version: a question for the tech lead). Changing it is Getting paid's job.
      const fresh = TrustAnswer.parse(await staffApi(TRUST_ANSWER_PATH));
      if (fresh.answer !== "UNANSWERED") setSaid({ answer: fresh.answer, message: null, already: true });
      else {
        const r = TrustAnswered.parse(await staffApi(TRUST_ANSWER_PATH, { method: "PUT", json: { answer: a } }));
        setSaid({ answer: r.answer, message: r.message ?? null, already: false });
      }
      requestAnimationFrame(() => box.current?.focus());
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    } catch (x) { setProblem(x instanceof StaffApiError ? x.message : "Not saved. Please try again."); setNotSetUp(x instanceof StaffApiError && x.problem.code === "PAYMENTS_NOT_SET_UP"); }
    finally { sending.current = false; setBusy(null); }
  };
  return (
    <section aria-labelledby="trust-question-h" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" data-trust-question>
      <h2 id="trust-question-h" className="text-base font-semibold">Do you hold client money in a trust account?</h2>
      <p className="text-sm text-text-muted">Yes lets you take deposits before the work. No means you bill after the work.</p>
      {problem ? <Notice tone="danger" title="Not saved"><span data-trust-problem>{problem}</span>{notSetUp ? <> <Link to="/money/settings/getting-paid" className="underline" data-trust-set-up-link>Set up payments in Getting paid</Link></> : null}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button className="max-sm:h-11" busy={busy === "YES"} disabled={!!busy} onClick={() => void answer("YES")} data-trust-answer="YES">Yes</Button>
        <Button variant="outline" className="max-sm:h-11" busy={busy === "NO"} disabled={!!busy} onClick={() => void answer("NO")} data-trust-answer="NO">No</Button>
      </div>
    </section>
  );
}
