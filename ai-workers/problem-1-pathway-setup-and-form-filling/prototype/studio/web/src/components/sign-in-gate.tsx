// STRAY-SIGNIN-GATE (R1.80; QA-1340, QA-1341, Major, film path; BACKLOG row's recommendation, P-484 (3) narrowed): off a
// local copy the case workspace (/cases/*) and every Content address need a firm sign-in. A signed-out visitor gets the
// firm's sign-in card at the address they typed, inside the firm's frame, with the line "Sign in to open Cases" (or
// Content); once signed in, the same address opens (nothing moves, so Back and the address stay theirs). A signed-in firm
// member at a Content address stays in the firm's frame and is told Content is not one of their firm's pages, never the
// old demo frame as a simulated person. On a local copy (GET /api/demo/status answers OK; any other answer is off local, review I1) nothing changes: the simulated
// people and their frame stay the demo's (P-484 (3) as decided). Nothing is drawn until the copy has answered which it is.
import * as React from "react";
import { Link } from "react-router-dom";
import { useLocalCopy } from "@/lib/api";
import { buttonVariants } from "@/components/ui/controls";
import { useStaffToken } from "@/modules/platform/session";
import { lazyPage, PageLoading } from "@/modules";

// ADOPT-04: the staff frame's code loads on first use here too (never in the first load of a public page).
const PlatformFrame = lazyPage(() => import("@/modules/platform/frame").then((m) => m.PlatformFrame));

export type GateGoal = "Cases" | "Content";

/** The gate: `children` (the area as it is today) on a local copy, and for a signed-in firm member at /cases; else the
 *  firm's frame (its sign-in card when signed out). */
export function SignInGate({ goal, children }: { goal: GateGoal; children: React.ReactElement }) {
  const local = useLocalCopy();
  const token = useStaffToken();
  if (local === undefined) return <PageLoading />;
  if (local) return children;
  // A firm session opens the case area, which draws the firm's own frame for it (runtime/session-restored.tsx useFirmFrame).
  if (goal === "Cases" && token) return children;
  return <PlatformFrame crumbs={[{ label: goal }]} signInGoal={goal}>{goal === "Content" ? <ContentNotForFirm /> : <PageLoading />}</PlatformFrame>;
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
