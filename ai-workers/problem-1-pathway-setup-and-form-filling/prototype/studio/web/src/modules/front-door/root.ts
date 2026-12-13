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
/** The address is the front door itself (the workspace keeps it public, never a staff tab). */
export const isFrontDoor = (path: string) => path === homePageHref();

/** The addresses that carry a client's single-use token in the path (signing, paying, the web form, portal activation). */
export const TOKEN_ADDRESSES: readonly RegExp[] = [/^(\/sign\/)[^/]+/, /^(\/money\/pay\/)[^/]+/, /^(\/front-office\/web-form\/)[^/]+/, /^(\/portal\/[^/]+\/activate\/)[^/]+/, /^(\/portal\/[^/]+\/reset\/)[^/]+/];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** BR-7 (review Nit 2, round 2 I2): the error page's reference names the page, never a token or the query: the query and
 *  hash go, a token address's token is masked, and any other long segment that is not a record id is masked too. */
export const referenceOf = (at: string) => {
  let p = at.split(/[?#]/)[0];
  for (const r of TOKEN_ADDRESSES) p = p.replace(r, "$1…");
  return p.split("/").map((s) => (s.length >= 24 && !UUID.test(s) && s !== "…" ? "…" : s)).join("/");
};
