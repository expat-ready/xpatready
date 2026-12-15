import * as React from "react";
import { staffToken, useRestoringSession, useStaffToken } from "@/modules/platform/session";
import { onForget } from "@/lib/sync/drafts";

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
 *  sign in again there (PlatformFrame keepsPage). With no sign-in seen, the local copy's simulated area. */
export function useFirmFrame(): boolean {
  const token = useStaffToken();
  const [seen, setSeen] = React.useState(false);   // state set in render
  const [left, setLeft] = React.useState<string | null>(null);   // the token an explicit Sign out left (it may still be in place)
  React.useEffect(() => onForget(() => { setSeen(false); setLeft(staffToken()); }), []);
  const fresh = !!token && token !== left;
  if (fresh && !seen) setSeen(true);
  return fresh || seen;
}
