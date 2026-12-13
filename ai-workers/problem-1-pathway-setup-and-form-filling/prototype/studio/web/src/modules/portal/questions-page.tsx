// CP1-PORTAL-Q (R1.62; CP-1-45, CP-1-103; CP1-D9): the signed-in client's "To answer" to-do opens their case's family-link
// questionnaire here, with no new flow: the same screens (runtime/questionnaire.tsx Sqr, one part per screen), read and
// saved through the portal's own door (/api/portal/cases/:id/questionnaire and its saves, api/src/portal-questionnaire.ts),
// which lets the portal session in as the case's family-link login. `?todo=<to-do id>` opens the to-do's own part, found in
// the view by its person and part title as the family link's Still needed list finds it (runtime/cases.tsx), then the
// address is `?part=N` like the family link's. Another client's case, a portal-off case and a closed case are the portal's
// one 404: "We can't find that case". No link is sent from here and nothing is stored but the answers.
import * as React from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { Loading } from "@/modules/front-office/sales/loading";
import { byPerson, QuestionnaireIoContext, Sqr, type QuestionnaireIo, type View } from "@/runtime/questionnaire";
import type { ViewQuestion } from "../../../../contracts/runtime";
import { TODO_SEP } from "../../../../contracts/portal-todos";
import { isProblem } from "./contract";
import { COPY } from "./copy";
import { PageHeading } from "./frame";
import { HOME, ReadFailed } from "./home-page";
import { NotFound } from "./case-page";
import { portalApi } from "./session";
import type { SignedIn } from "./states";

const back = "inline-flex min-h-11 items-center self-start text-base font-medium text-text-link underline outline-none focus-visible:ring-2 focus-visible:ring-primary";
export const QUESTIONS = { title: "Your questions", backToCase: "Your case", errorTitle: "Your questions" } as const;

/** One call to the portal's questionnaire door through the portal's one client (portalApi: this tab's session; a 401 ends it
 *  there). A refusal becomes the questionnaire's own error type (ApiError: a 409 resets the field), with the server's sentence. */
async function portalQ<T>(token: string, path: string, init: { method?: string; json?: unknown } = {}): Promise<T> {
  try { return await portalApi<T>(path, { ...init, token }); }
  catch (e) {
    if (!isProblem(e)) throw e;
    throw new ApiError(e.detail ?? (e.status ? `Refused (${e.status}).` : "No answer from the server. Try again."), e.status, { errors: Object.entries(e.fields ?? {}).map(([field, message]) => ({ field, message })) });
  }
}

const cell = (q: ViewQuestion, row?: string) => (row ? q.rows.find((r) => r.row === row)?.answer ?? null : q.answer);
const at = (id: string) => `/cases/${encodeURIComponent(id)}`;
export const questionsKey = (firmKey: string, caseId: string) => ["portal", firmKey, "questions", caseId];
function portalIo(firmKey: string, token: string): QuestionnaireIo {
  return {
    mode: "portal", viewKey: (id) => questionsKey(firmKey, id), freshKey: (id) => questionsKey(firmKey, id),
    put: (id, q, value, row) => portalQ(token, `${at(id)}/answers/${q.subjectId}/${q.fact}`, { method: "PUT", json: { value, expectedId: cell(q, row)?.id ?? null, ...(row ? { row } : {}) } }),
    addRow: (id, subject, group) => portalQ(token, `${at(id)}/groups/${subject}/rows`, { method: "POST", json: { group } }),
    removeRow: (id, subject, row) => portalQ(token, `${at(id)}/groups/${subject}/rows/${row}`, { method: "DELETE" }),
    noneApply: (id, subject, group, body) => portalQ(token, `${at(id)}/groups/${subject}/${group}/none-apply`, { method: "PUT", json: body }),
    reconfirm: (id, answer, value) => portalQ(token, `${at(id)}/answers/${answer}/reconfirm`, { method: "POST", json: { value } }),
  };
}

/** The part a Still needed answer item opens (its id `answer:<person>|<part title>`): the person's part, or their
 *  relative's (`<person>/parent_1`), with that title, in the order the questionnaire shows; -1 when it is not there now. */
export function partOfItem(view: View, itemId: string): number {
  const m = /^answer:([^|]+)\|(.*)$/.exec(itemId);
  if (!m) return -1;
  const [, person, title] = m;
  return byPerson(view).sections.findIndex((s) => (s.subjectId === person || s.subjectId.startsWith(`${person}/`)) && (s.title ?? s.section) === title);
}

export function QuestionsPage({ firmKey, token, me }: SignedIn) {
  const { id = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const io = React.useMemo(() => portalIo(firmKey, token), [firmKey, token]);
  const view = useQuery({ retry: false, refetchOnWindowFocus: true, queryKey: questionsKey(firmKey, id), queryFn: () => portalQ<View>(token, `${at(id)}/questionnaire`) });
  const todo = sp.get("todo");
  // The to-do's part, once the view is read: the address becomes the family link's own `?part=N` (replaced, not added).
  React.useLayoutEffect(() => {
    if (todo === null || !view.data) return;
    const sep = todo.indexOf(TODO_SEP), n = sep > 0 && todo.slice(0, sep).toLowerCase() === view.data.case.id.toLowerCase() ? partOfItem(view.data, todo.slice(sep + 1)) : -1;
    setSp(n >= 0 ? { part: String(n + 1) } : {}, { replace: true });
  }, [todo, view.data, setSp]);
  if (view.isPending || (todo !== null && view.isSuccess)) return <Loading label={COPY.loading} rows={3} />;
  if (view.isError) {
    if ((view.error as ApiError).status === 404) return <NotFound firmKey={firmKey} firm={me.firm.name} />;
    return <section className="flex flex-col gap-3"><PageHeading id="questions-error">{QUESTIONS.errorTitle}</PageHeading><ReadFailed problem={{ status: (view.error as ApiError).status ?? 0 }} retry={() => void view.refetch()} what="questions" headingId="questions-error" /></section>;
  }
  return (
    <div className="flex flex-col gap-6" data-portal-questions={view.data.case.id}>
      <Link to={`/portal/${encodeURIComponent(firmKey)}/cases/${encodeURIComponent(view.data.case.id)}`} className={back} data-portal-back-case><span aria-hidden>← </span>{QUESTIONS.backToCase}</Link>
      <QuestionnaireIoContext.Provider value={io}>
        <Sqr view={byPerson(view.data)} />
      </QuestionnaireIoContext.Provider>
      <Link to={`/portal/${encodeURIComponent(firmKey)}`} className={back} data-portal-back><span aria-hidden>← </span>{HOME.back}</Link>
    </div>
  );
}
