import * as React from "react";
import { pickerMade, staffHandle, useRestoringSession, useStaffToken } from "@/modules/platform/session";
import { onForget } from "@/lib/sync/drafts";
import { useLocation } from "react-router-dom";

/** QA-1075: a reload, a typed case address or a new tab gets its staff session back through the refresh cookie
 *  (modules/platform/session.ts restore(): the access token lives in page memory only), and that answer comes after the
 *  first render. The case pages' reads go out at once and send x-staff-session only when the token is already there
 *  (lib/api.ts), so off a local copy they were refused "Sign in first" and, never retried, stayed refused. Like the
 *  platform frame (modules/platform/frame.tsx), the case and client pages wait inside their Frame (header, navigation and
 *  main landmark stay) until the restore has answered. */
export function SessionRestored({ children }: { children: React.ReactNode }) {
  return useRestoringSession() ? <p role="status" className="text-sm text-text-muted" data-loading data-restoring>Checking who is signed in…</p> : <>{children}</>;
}

/** QA-1302 (tech lead, option 1): does this case or client area draw the firm's frame? From the first sign-in seen here
 *  until an explicit Sign out (lib/sync/drafts.tsx onForget: this window's Sign out, or the same person's in another
 *  window). A session that ends by itself (elsewhere, expired, refused) keeps the area: its pages say so in place and
 *  sign in again there (PlatformFrame keepsPage). With no sign-in seen, the local copy's simulated area. A sign-in made
 *  inside a page of the simulated area (a local copy's embedded stand-in, e.g. a case's File details: check_csd6) leaves
 *  that page as it is, open dialog and all, and the firm's frame takes over at the next address; a session being
 *  restored as the page loads is not such a sign-in (the area waits, then opens in the firm's frame). A session the
 *  person picker made (session.ts pickerMade, SE-2) is never a firm sign-in. */
export function useFirmFrame(): boolean {
  const token = useStaffToken();
  const restoring = useRestoringSession();
  const { pathname } = useLocation();
  const [seen, setSeen] = React.useState(false);   // state set in render
  const [left, setLeft] = React.useState<string | null>(null);   // the session handle an explicit Sign out left (it may still be in place)
  const [simulatedAt, setSimulatedAt] = React.useState<string | null>(null);   // the address the simulated area was drawn on
  // CL-A (QA-1330, bug cluster A): the address an explicit Sign out was made on. Sign out opens the front door `/` in this
  // tab (workspace.tsx startAlone, SIGNIN-LANDING) once the session has ended; until then the area keeps the firm's frame
  // here (its page as it was: PlatformFrame keepsPage), so it never draws the local copy's simulated area, whose first
  // render chose the Case officer for a browser with no person (runtime/cases.tsx SimulatedCaseArea) and so made `/` hand
  // the signed-out person on to /cases, to a case page reading "Your sign-in is no longer valid" with no Sign in.
  const [leftAt, setLeftAt] = React.useState<string | null>(null);
  React.useEffect(() => onForget(() => { setSeen(false); setLeft(staffHandle()); setLeftAt(window.location.pathname); }), []);   // the handle, as useStaffToken gives (fresh review r1 Nit 1)
  // SE-2 (CI part 19 on #7272): a session the person picker made for a simulated staff-pages person is the local copy's
  // scaffolding, not a firm sign-in: the area keeps the simulated frame, its picker and hand-off buttons (SE-2 P2, P5).
  const fresh = !!token && token !== left && !pickerMade(token);
  if (fresh && !seen) setSeen(true);
  const firm = fresh || seen;
  const leaving = leftAt === pathname && !fresh;   // CL-A: signed out here; the front door replaces this page
  if (leftAt !== null && !leaving) setLeftAt(null);   // review Nit 2: another address or a new sign-in ends it
  if (!firm && !leaving && !restoring && simulatedAt !== pathname) setSimulatedAt(pathname);
  if (firm && simulatedAt !== null && simulatedAt !== pathname) setSimulatedAt(null);
  return leaving || (firm && simulatedAt !== pathname);
}
