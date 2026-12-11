import * as React from "react";
import { useRestoringSession } from "@/modules/platform/session";

/** QA-1075: a reload, a typed case address or a new tab gets its staff session back through the refresh cookie
 *  (modules/platform/session.ts restore(): the access token lives in page memory only), and that answer comes after the
 *  first render. The case pages' reads go out at once and send x-staff-session only when the token is already there
 *  (lib/api.ts), so off a local copy they were refused "Sign in first" and, never retried, stayed refused. Like the
 *  platform frame (modules/platform/frame.tsx), the case and client pages wait inside their Frame (header, navigation and
 *  main landmark stay) until the restore has answered. */
export function SessionRestored({ children }: { children: React.ReactNode }) {
  return useRestoringSession() ? <p role="status" className="text-sm text-text-muted" data-loading data-restoring>Checking who is signed in…</p> : <>{children}</>;
}
