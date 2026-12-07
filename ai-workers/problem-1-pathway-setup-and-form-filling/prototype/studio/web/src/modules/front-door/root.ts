// IR-12 BR-1 (concept screens/IR-12 §3): where `/` goes, from what this browser already holds, with no network wait.
// Order: a firm staff session (its token, or the signed-in mark R1.5 keeps while the token is restored) → /home; our
// console's session → /system; a chosen person this workspace does not know → /sign-in?unknown=1 (BK-4a BR-6); a chosen
// known simulated person → their home (Content people → /content, others → /cases); else the landing page (null).
export type RootFacts = { staff: boolean; mark: boolean; system: boolean; chosen: boolean; known: boolean; studio: boolean };

/** The address `/` hands over to, or null for the landing page. `search` ("?q=visa") is kept on the hand-over to /content. */
export function rootTarget(f: RootFacts, search = ""): string | null {
  if (f.staff || f.mark) return "/home";
  if (f.system) return "/system";
  if (f.chosen && !f.known) return "/sign-in?unknown=1";
  if (f.chosen) return f.studio ? `/content${search}` : "/cases";
  return null;
}

/** The public home page's address. The not-found and error pages reach `/` only through this helper (review N2). */
export const homePageHref = () => "/";

/** BR-8: the quiet demo link's address, in one constant (IJ-6 retires the picker and FD-3 adds /walk: one line each). */
export const DEMO_DOOR = "/sign-in";
