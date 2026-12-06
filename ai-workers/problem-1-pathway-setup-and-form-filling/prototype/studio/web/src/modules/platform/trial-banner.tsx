// PF-16 (trial banner part; R1.90 "trial banner counts days"): the trial banner on every signed-in page in PF-6's frame,
// from GET /api/platform/billing/banner. Only for people who hold `agent/subscription:pay` (Owner and Admin, PF-3); anyone
// else never asks (the read answers them 403). Neutral (the info bar) while more than 3 days are left, amber (the warn
// bar) in the last 3 days and once the end has passed; nothing when the firm is not in a trial or the read fails. Its words
// are Plan and billing's own trial line (`trialLine`, PF-5s part 2: an end passed, a trial set to cancel, a card saved,
// Stripe unreachable), so the two never disagree (review M1, M2). Wording Sample.
// PF-5s-p3 (qa's R1.22 note on #5275): the hold banner, for EVERY signed-in staff member of a firm on PAYMENT_HOLD, from
// GET /api/platform/billing/hold. Owner and Admin (subscription:pay) get the way to Plan and billing; anyone else is told
// who can pay. ExpatReady's own facts only, no legal duty named (SA-2-38). `isHoldError`: a page section that a hold pauses
// (the 402 PAYMENT_HOLD answer) says so in place of "Could not load…". Wording Sample.
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Notice } from "@/components/ui/controls";
import type { Me } from "@/modules/front-office/sales/contract";
import { trialLine, type Billing } from "./saas/billing-contract";
import { staffApi, StaffApiError, useStaffToken } from "./session";

export const BannerAnswer = z.discriminatedUnion("show", [
  z.object({ show: z.literal(false) }),
  z.object({ show: z.literal(true), daysLeft: z.number().int().min(0), trialEndsAt: z.string(), cardOnFile: z.boolean().nullable(), cancelAtPeriodEnd: z.boolean().nullable(), tone: z.enum(["neutral", "amber"]) }),
]);
type Shown = Extract<z.infer<typeof BannerAnswer>, { show: true }>;
export const BANNER_KEY = "agent/subscription:pay", CARD_KEY = "agent/subscription:update-card";

/** The banner's words: Plan and billing's trial line for the same facts (no React, so a check can read them). */
export function bannerWords(b: Shown, now: number, canCard: boolean): { text: string; next: string | null } {
  const facts = { status: "TRIAL", trialEndsAt: b.trialEndsAt, cardOnFile: b.cardOnFile, cancelAtPeriodEnd: b.cancelAtPeriodEnd, billingAvailable: b.cardOnFile !== null } as Billing;
  const t = trialLine(facts, now, canCard);
  return { text: t?.text ?? "", next: t?.next ?? null };
}

export function TrialBanner({ me }: { me: Me }) {
  const token = useStaffToken(), here = useLocation().pathname, allowed = me.keys.includes(BANNER_KEY);
  const q = useQuery({ queryKey: ["pf", "billing-banner", token], enabled: !!token && allowed, retry: false, staleTime: 60_000, queryFn: async () => BannerAnswer.parse(await staffApi("/platform/billing/banner")) });
  const b = q.data;
  if (!allowed || !b?.show) return null;
  const w = bannerWords(b, Date.now(), me.keys.includes(CARD_KEY));
  return (
    <div className="mb-4" data-trial-banner={b.tone}><Notice tone={b.tone === "amber" ? "warn" : "info"}
      action={w.next && here !== "/settings/billing" ? <Link to="/settings/billing" className="shrink-0 text-sm font-medium text-text-link underline underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-trial-banner-card>Add a card</Link> : null}>
      <span className="font-medium text-text" data-trial-banner-days={b.daysLeft}>{w.text}</span>{w.next ? <> {w.next}</> : null}
    </Notice></div>
  );
}

export const HoldAnswer = z.object({ held: z.boolean() });
export const HOLD_COPY = {
  lead: "Your firm's subscription is on hold.",
  // Right for both hold reasons (a payment, or the business address the invoice's tax needs; break m2): Plan and billing
  // says which.
  payer: "Most of the app is paused until billing is up to date. Plan and billing says what is needed.",
  other: "Most of the app is paused until billing is up to date. Your firm's Owner or an Admin can sort it out in Plan and billing.",
  link: "Go to Plan and billing",
  paused: "Paused while your firm's subscription is on hold.",
} as const;
export const HOLD_KEY = (token: string | null) => ["pf", "billing-hold", token] as const;
/** The 402 a held firm's paused route answers (PF-5 part 2's PaymentHoldGate). */
export const isHoldError = (e: unknown): boolean => e instanceof StaffApiError && e.status === 402 && (e.problem as { code?: string }).code === "PAYMENT_HOLD";

export function HoldBanner({ me }: { me: Me }) {
  const token = useStaffToken(), here = useLocation().pathname, payer = me.keys.includes(BANNER_KEY);
  const q = useQuery({ queryKey: HOLD_KEY(token), enabled: !!token, retry: false, staleTime: 60_000, queryFn: async () => HoldAnswer.parse(await staffApi("/platform/billing/hold")) });
  if (!q.data?.held) return null;
  return (
    <div className="mb-4" data-hold-banner><Notice tone="warn"
      action={payer && here !== "/settings/billing" ? <Link to="/settings/billing" className="shrink-0 text-sm font-medium text-text-link underline underline-offset-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-hold-banner-link>{HOLD_COPY.link}</Link> : null}>
      <span className="font-medium text-text">{HOLD_COPY.lead}</span> {payer ? HOLD_COPY.payer : HOLD_COPY.other}
    </Notice></div>
  );
}
/** Review N2: a hold's 402 is not tried again (it answers the same at once). */
export const noRetryOnHold = (n: number, e: unknown) => !isHoldError(e) && n < 1;
/** Review N3, break m1: a section that meets a hold's 402 (or Plan and billing after a change) asks the banner again, so
 *  it never lags the hold by its one-minute cache in either direction. */
export function useHoldSeen(error: unknown) {
  const qc = useQueryClient(), token = useStaffToken(), held = isHoldError(error);
  React.useEffect(() => { if (held) void qc.invalidateQueries({ queryKey: HOLD_KEY(token) }); }, [held, qc, token]);
}
