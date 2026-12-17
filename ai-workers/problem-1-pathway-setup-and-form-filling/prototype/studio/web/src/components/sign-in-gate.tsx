// STRAY-SIGNIN-GATE (R1.80; QA-1340, QA-1341, Major, film path; BACKLOG row's recommendation, P-484 (3) narrowed): off a
// local copy the case workspace (/cases/*) and every Content address need a firm sign-in. A signed-out visitor gets the
// firm's sign-in card at the address they typed, inside the firm's frame, with the line "Sign in to open Cases" (or
// Content); once signed in, the same address opens (nothing moves, so Back and the address stay theirs). A signed-in firm
// member at a Content address stays in the firm's frame and is told Content is not one of their firm's pages, never the
// old demo frame as a simulated person. On a local copy (GET /api/demo/status answers, neither 404 nor a server error: review I1) nothing changes: the simulated
// people and their frame stay the demo's (P-484 (3) as decided). Nothing is drawn until the copy has answered which it is.
// QA-1341 / QA-1342 (FILM-MAJORS-FIX): on a local copy too, a firm member signed in by the staff sign-in (not the picker) at
// a Content address gets the firm's frame and its Content-is-not-yours body.
import * as React from "react";
import { Link } from "react-router-dom";
import { getActor, personChosen, useActorId, useLocalCopy } from "@/lib/api";
import { isStudioPerson } from "@/lib/simulated-people";
import { buttonVariants } from "@/components/ui/controls";
import { pickerMade, staffHandle, useStaffToken } from "@/modules/platform/session";
import { onForget } from "@/lib/sync/drafts";
import { lazyPage, PageLoading } from "@/modules";

// ADOPT-04: the staff frame's code loads on first use here too (never in the first load of a public page).
const PlatformFrame = lazyPage(() => import("@/modules/platform/frame").then((m) => m.PlatformFrame));

export type GateGoal = "Cases" | "Content";

/** The gate: `children` (the area as it is today) on a local copy, and for a signed-in firm member at /cases; else the
 *  firm's frame (its sign-in card when signed out). */
export function SignInGate({ goal, children }: { goal: GateGoal; children: React.ReactElement }) {
  const local = useLocalCopy();
  const signedIn = useFirmSignedIn();
  useActorId();   // QA-1341: a pick on the sign-in page draws the gate again
  if (local === undefined) return <PageLoading />;
  // QA-1341 (its signed-in half, on a local copy too): a firm member signed in (not by the person picker) at a Content
  // address stays in the firm's frame and is told Content is not one of their firm's pages, never handed the Studio as the
  // simulated Configuration author; a Studio person picked on purpose on the sign-in page still opens Content.
  if (local && goal === "Content" && signedIn && !(personChosen() && isStudioPerson(getActor()))) return <PlatformFrame crumbs={[{ label: goal }]}><ContentNotForFirm /></PlatformFrame>;
  if (local) return children;
  // A firm sign-in opens the case area, which draws the firm's own frame for it (runtime/session-restored.tsx useFirmFrame).
  if (goal === "Cases" && signedIn) return children;
  return <PlatformFrame crumbs={[{ label: goal }]} signInGoal={goal}>{goal === "Content" ? <ContentNotForFirm /> : <PageLoading />}</PlatformFrame>;
}

/** Break M1, M2, m2 (on #7491): the case area's own rule (useFirmFrame), so the gate and the area never disagree: from the
 *  first firm sign-in seen here until an explicit Sign out. A session that ends by itself (signed in elsewhere, expired, a
 *  refused refresh) keeps the case page (its sections say so and sign in again in place: QA-1302's keepsPage), never swapped
 *  for this card (M2); Sign out ends it at once, in the same render that turns the area's firm frame off, so the area never
 *  draws its simulated frame or stores a simulated person off a local copy (M1); a session the person picker made is not a
 *  firm sign-in (m2). */
function useFirmSignedIn(): boolean {
  const token = useStaffToken();
  const [seen, setSeen] = React.useState(false);   // state set in render, as useFirmFrame
  const [left, setLeft] = React.useState<string | null>(null);   // the session handle an explicit Sign out left
  React.useEffect(() => onForget(() => { setSeen(false); setLeft(staffHandle()); }), []);
  const fresh = !!token && token !== left && !pickerMade(token);
  if (fresh && !seen) setSeen(true);
  return fresh || seen;
}

/** A firm member at a Content address: where they are and the way on, in their own frame. */
function ContentNotForFirm() {
  React.useEffect(() => { document.title = "Content · ExpatReady"; }, []);
  return (
    <section aria-labelledby="gate-content-h" className="mx-auto my-12 max-w-xl px-6 text-center" data-gate-content>
      <h1 id="gate-content-h" className="text-2xl font-semibold">Content is not one of your firm's pages</h1>
      <p className="mt-2 text-sm text-text-muted">The immigration programs your cases use are set up by ExpatReady. Your firm's work is in your menu.</p>
      <div className="mt-5 flex justify-center"><Link to="/home" className={buttonVariants({ variant: "default", size: "lg" })} data-gate-home>Go to your home</Link></div>
    </section>
  );
}
