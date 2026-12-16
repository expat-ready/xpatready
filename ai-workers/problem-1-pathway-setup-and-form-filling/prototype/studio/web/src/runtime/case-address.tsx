// STRAY-CASE-NOTFOUND (QA-1343; IR-12 BR-6, "one not-found page for every unknown address"): an address under /cases
// whose id names no case shows the product's Page not found with "Back to cases", never a red notice or a page drawn
// for a case that does not exist. An id that is not a case id's shape (/cases/client, /cases/new, a made-up word, a real
// id with a letter added, a space, 300 letters) is answered here, with no read sent. An id of the right shape is asked
// once (GET /api/runtime/cases/:id, the case's own read): 404 is Page not found; any other answer (the case, a refusal,
// a session to sign in to, a failed request) leaves the page to say what it says today. The page's own reads go out
// at once, beside this one; the page is only kept out of sight until this read has answered, so an unknown case never
// shows the page's red notice first.
import * as React from "react";
import { useParams } from "react-router-dom";
import { ApiError, useActorId, useApi } from "@/lib/api";
import { useWhere } from "@/components/frame";
import { NotFoundBody } from "@/components/not-found-page";
import { Skeleton } from "@/components/ui/skeleton";
import { noRetryOnRefusal } from "./questionnaire";

/** A case id's shape (a UUID, as the database makes them; the api's reach() refuses any other the same way). */
export const CASE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const BACK_TO_CASES = { to: "/cases", label: "Back to cases" } as const;

/** Around a case route's page (`/cases/:id…`): the page for a case that exists, Page not found for one that does not. */
export function KnownCase({ children }: { children: React.ReactNode }) {
  const { id = "" } = useParams();
  const actor = useActorId();
  const shaped = CASE_ID.test(id);
  const seen = useApi<unknown>(["runtime", "case-known", id, actor], shaped ? `/runtime/cases/${id}` : null, { retry: noRetryOnRefusal });
  if (!shaped || (seen.error instanceof ApiError && seen.error.status === 404)) return <NoSuchCase />;
  // One tree for both states (the page is not mounted twice): out of sight while the read is out, in place once it answers.
  const waiting = seen.isLoading;
  return (
    <>
      {waiting ? <div className="space-y-3" role="status" aria-label="Loading the case"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-24 w-full" /></div> : null}
      <div hidden={waiting} className={waiting ? undefined : "contents"} data-known-case>{children}</div>
    </>
  );
}

/** The not-found body, and the frame's line and tab named "No such page" (as the area's own catch-all route), never the
 *  page the address would have been ("Case", "Client questionnaire") nor a link to a case that does not exist. */
function NoSuchCase() {
  useWhere([{ label: "Cases", to: "/cases" }, { label: "No such page" }], BACK_TO_CASES);
  return <NotFoundBody back={BACK_TO_CASES} />;
}
