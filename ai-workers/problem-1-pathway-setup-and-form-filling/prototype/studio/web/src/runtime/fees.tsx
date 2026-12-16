// C6.12 Fees on the case page (screens lane, M3 sprint row B5, ruling R11; product/screens/B5/concept.md on the fee block
// Lead 12 approved on #1074, concept r2 Part A; P-247, P-171, BR-16, BR-18, G15): at the foot of each submission in
// "Submission to IRCC", every fee on the filing it is paid on, with its basis and the server's reason; the submission's
// totals with the family maximum applied; the case's total when it has more than one submission; the sources once.
// Read-only, from GET /runtime/cases/:id/prepare (the panel's own read): the page prices nothing, writes no amount or fee
// name of its own (P-319) and leaves every word of money to the engine (engine/runtime/filings.ts), except writing the
// server's whole cents as "CAD n" by the engine's own rule. Paying is not built. No model call (US$0).
import * as React from "react";
import { NewTabLink } from "@/components/new-tab-link";
import { useRecording } from "@/lib/demo-chrome";

type Source = { page: string; url: string; read: string };
/** A submission's line total, as engine/runtime/filings.ts familyFee gives it. */
/** `basis` (B133): the fee table line's own basis (P-247), sent by the engine on each total. */
type Total = { line: string; label: string; basis?: string; people: number; family_max_cents: number; family_from: number; total_cents: number; cap_applied: boolean; why: string; source?: Source };
/** `fees_recorded` (B152): the group's fees are read from what was recorded, on that day. */
type Group = { id: string; kind: string; label?: string; filings: string[]; totals?: Total[]; total_cents?: number | null; fees_recorded?: { at: string } };
/** A fee line as GET …/prepare maps it (api/src/case-prepare.ts): `subject` is the person the line is for. */
type FeeLine = { filing: string; subject: string; key: string; line: string; amount_words: string; exempt: boolean; reason: string; waiting?: string; source_detail?: Source | null };
type Applicant = { subject: string; label: string; mode: string };
/** `record` (C8.2): present once the filing's submission is recorded. */
type Filing = { id: string; label: string; owner?: { subject: string; label: string }; applicants: Applicant[]; record?: unknown };
type NotFiling = { subject: string; label: string; why: string };
/** The part of the prepare view the fee block reads; every field the panel does not need is optional. */
export type FeesView = { groups: Group[]; filings: Filing[]; fees?: FeeLine[]; not_filing?: NotFiling[]; fees_worked_out?: boolean; fees_why?: string | null; basis?: string };

/** Whole cents as the engine writes them (engine/runtime/filings.ts `cad`): "CAD 570", cents only when there are any. */
export const cadWords = (cents: number) => `CAD ${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

/** A fee's basis in P-247's words, once per fee on its totals line (challenge M1: never on a person's row, where an exempt
 *  or uncapped row would read "Family maximum"). Read from the total's own `basis` field (B133), never from its words or
 *  its maximum; a basis the page does not know (or none) names nothing, never a guessed one: then only the why shows. */
export function basisOf(t: Total | undefined): string | null {
  switch (t?.basis) {
    case "family_maximum": return `Per person, with a family maximum of ${cadWords(t.family_max_cents)} from ${t.family_from} people applying together`;
    case "per_person_by_role": return "Per person by role";
    case "per_application": return "Per application";
    default: return null;
  }
}

/** A source's date as the table gives it: a page's own date is never shown as the day we read it (challenge m). */
const dateOf = (read: string) => /page date/i.test(read) ? `page date ${read.replace(/\s*\(page date\)\s*/i, "").trim()}` : `read ${read}`;

/** Each distinct source of the submission's lines and exemptions, once (concept BR-7). */
function sourcesOf(totals: Total[], lines: FeeLine[]): Source[] {
  const all = [...totals.map((t) => t.source), ...lines.map((l) => l.source_detail)].filter((s): s is Source => !!s?.url);
  return all.filter((s, i) => all.findIndex((x) => x.url === s.url) === i);
}

/** B151: the people of the case who pay no fee, named with the server's words (people with no filing, once), and the
 *  declared-only applicants of the given filings. Shown in the priced and the unpriced state alike (Devin on #1233). */
function NoFee({ notFiling, declared }: { notFiling: NotFiling[]; declared: Applicant[] }) {
  if (!notFiling.length && !declared.length) return null;
  return (
    <ul className="mt-2 space-y-0.5 text-sm" data-fee-not-filing>
      {notFiling.map((n) => <li key={n.subject} className="[overflow-wrap:anywhere]" data-fee-no-filing={n.subject}><span className="font-medium">{n.label}: no fee.</span> <span className="text-text-muted">{n.why}</span></li>)}
      {declared.map((a) => <li key={`declared-${a.subject}`} className="[overflow-wrap:anywhere]" data-fee-declared={a.subject}><span className="font-medium">{a.label}:</span> <span className="text-text-muted">Declared only: no fee</span></li>)}
    </ul>
  );
}

/** B151 (until or after B152): where a recorded group's fees come from: as recorded on its day (B152's snapshot), or, for
 *  a group recorded before B152, as worked out today, which is not the amount recorded. Nothing for an unrecorded group. */
function RecordedNote({ group, filings }: { group: Group; filings: Filing[] }) {
  if (group.fees_recorded?.at) return <p className="mt-0.5 text-sm text-text-muted" data-fees-recorded={group.fees_recorded.at}>Fees as recorded on {new Date(group.fees_recorded.at).toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" })}</p>;
  if (filings.some((f) => f.record)) return <p className="mt-0.5 text-sm text-text-muted" data-fees-recorded="today">Fees as worked out today, not the amount recorded</p>;
  return null;
}

/** The fee block of one submission group. `first`: the case's first submission, which also lists the people with no filing. */
export function FeeBlock({ view, group, first }: { view: FeesView; group: Group; first: boolean }) {
  const h = `fees-${group.id}`, name = group.label ?? "this submission";
  // B151: not worked out: the server's words once, under the first submission, and the people with no fee (the case's
  // people with no filing, and every declared-only applicant of the case's filings), never an amount.
  if (view.fees_worked_out === false) return !first ? null : (
    <div className="mt-3" data-fees={group.id} data-fees-worked-out="false">
      <h4 id={h} className="text-sm font-semibold">Fees</h4>
      <p className="mt-1 text-sm text-text-muted [overflow-wrap:anywhere]">{view.fees_why ?? "The fees are not worked out for this case."}</p>
      <NoFee notFiling={view.not_filing ?? []} declared={view.filings.flatMap((f) => f.applicants.filter((a) => a.mode === "declared_only")).filter((a, i, all) => all.findIndex((x) => x.subject === a.subject) === i)} />
    </div>
  );
  if (!view.fees) return null;
  const filings = group.filings.map((id) => view.filings.find((f) => f.id === id)).filter((f): f is Filing => !!f);
  const totals = group.totals ?? [];
  const lines = view.fees.filter((l) => group.filings.includes(l.filing));
  const sources = sourcesOf(totals, lines);
  const waiting = lines.filter((l) => l.waiting).length;
  return (
    <div className="mt-3" data-fees={group.id}>
      <h4 id={h} className="text-sm font-semibold">Fees</h4>
      <RecordedNote group={group} filings={filings} />
      {/* Break m4: the table is named by its caption, which lists the submission's filings, so six split submissions
          (each "One submission") are told apart by a screen reader. */}
      <table className="mt-1 w-full table-fixed border-collapse text-left text-sm">
        <caption className="sr-only">Fees for {name}: {filings.map((f) => f.label).join(", ")}</caption>
        <colgroup><col className="w-[34%]" /><col className="w-[16%]" /><col /></colgroup>
        <thead className="text-xs text-text-muted"><tr>
          <th scope="col" className="border-b border-border py-1.5 pr-3 font-medium">Fee</th>
          <th scope="col" className="border-b border-border py-1.5 pr-3 font-medium">Amount</th>
          <th scope="col" className="border-b border-border py-1.5 font-medium">Why</th>
        </tr></thead>
        {filings.map((f) => {
          const mine = lines.filter((l) => l.filing === f.id), declared = f.applicants.filter((a) => a.mode === "declared_only");
          return (
            <tbody key={f.id} data-fee-filing={f.id}>
              <tr><th scope="rowgroup" colSpan={3} className="pt-2 pb-1 text-xs font-semibold text-text [overflow-wrap:anywhere]">{f.label}</th></tr>
              {mine.map((l) => {
                const other = f.owner && l.subject !== f.owner.subject ? f.applicants.find((a) => a.subject === l.subject)?.label : null;
                return (
                  <tr key={`${l.key}-${l.subject}`} data-fee-line={l.key} data-fee-subject={l.subject} data-fee-exempt={l.exempt ? "true" : "false"} data-fee-waiting={l.waiting ?? undefined}>
                    <th scope="row" className="border-b border-border py-1.5 pr-3 align-top font-normal [overflow-wrap:anywhere]">
                      {l.line}{other ? <span className="text-text-muted"> · for {other}</span> : null}
                    </th>
                    <td className="border-b border-border py-1.5 pr-3 align-top [overflow-wrap:anywhere]" data-fee-amount>{l.waiting ? <span className="text-text-muted">Not counted yet</span> : l.amount_words}</td>
                    <td className="border-b border-border py-1.5 align-top text-text-muted [overflow-wrap:anywhere]">{l.reason}</td>
                  </tr>
                );
              })}
              {declared.map((a) => (
                <tr key={`declared-${a.subject}`} data-fee-declared={a.subject}>
                  <th scope="row" className="border-b border-border py-1.5 pr-3 align-top font-normal [overflow-wrap:anywhere]">{a.label}</th>
                  <td className="border-b border-border py-1.5 pr-3 align-top">—</td>
                  <td className="border-b border-border py-1.5 align-top text-text-muted">Declared only: no fee</td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
      {totals.length ? <ul className="mt-2 space-y-0.5 text-sm" data-fee-totals>
        {totals.map((t) => { const basis = basisOf(t), w = lines.filter((l) => l.key === t.line && l.waiting).length; return <li key={t.line} className="[overflow-wrap:anywhere]" data-fee-total-line={t.line}><span className="font-medium">{t.label}: {cadWords(t.total_cents)}{w ? " so far" : ""}</span>{w ? <span className="text-text-muted"> · {w} not counted yet</span> : null}{basis ? <span className="text-text-muted"> · <span data-fee-basis>{basis}</span></span> : null} <span className="text-text-muted">· {t.why}</span></li>; })}
      </ul> : null}
      {/* Challenge M2: while a fee waits for a fact the total is not final, and says so (the server leaves the line out). */}
      {group.total_cents != null ? <p className="mt-1 text-sm font-semibold" data-fee-total>{waiting ? "Total so far" : "Total for this submission"}: {cadWords(group.total_cents)}{waiting ? <span className="font-normal text-text-muted" data-fee-waiting-count> · {waiting} fee{waiting === 1 ? "" : "s"} not counted yet</span> : null}</p> : null}
      {first ? <NoFee notFiling={view.not_filing ?? []} declared={[]} /> : null}
      {sources.length ? <p className="mt-2 text-xs text-text-muted [overflow-wrap:anywhere]" data-fee-sources>Sources: {sources.map((s, i) => <React.Fragment key={s.url}>{i ? " · " : ""}<NewTabLink href={s.url} reason="outside site: the official page a fee cites">{s.page}</NewTabLink> ({dateOf(s.read)})</React.Fragment>)}</p> : null}
    </div>
  );
}

/** The panel's foot: the case's total when it has more than one submission (each priced on its own, so a family maximum
 *  covers one submission only), and the basis sentence once ("… Sample until the immigration expert confirms …"). */
export function CaseFees({ view }: { view: FeesView }) {
  const recording = useRecording(); // F-10 (QA-1304): the basis without our build note while recording (IR-1)
  if (!view.fees || view.fees_worked_out === false) return null;
  const priced = view.groups.filter((g) => g.total_cents != null);
  const sum = priced.reduce((s, g) => s + (g.total_cents ?? 0), 0), waiting = view.fees.filter((l) => l.waiting).length;
  return (
    <div className="border-t border-border px-4 py-3" data-case-fees>
      {priced.length > 1 ? <p className="text-sm font-semibold" data-case-fee-total>{waiting ? "Total for the case so far" : "Total for the case"}: {cadWords(sum)} <span className="font-normal text-text-muted">· {priced.length} submissions, each priced on its own{waiting ? ` · ${waiting} fee${waiting === 1 ? "" : "s"} not counted yet` : ""}</span></p> : null}
      {view.basis ? <p className={`${priced.length > 1 ? "mt-1 " : ""}text-xs text-text-muted [overflow-wrap:anywhere]`} data-fee-basis-sentence>{recording ? view.basis.replace(/ ?Paying is not built\./, "") : view.basis}</p> : null}
    </div>
  );
}
