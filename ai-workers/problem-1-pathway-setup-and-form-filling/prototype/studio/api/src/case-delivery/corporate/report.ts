// CS-98c (R1.80; AG-17-28@9778fee0, AG-17-30@ab4f1961): the final recruitment report of an LMIA file, through
// DocumentRenderPort with the key `case.corporate.recruitment_report`, as a PDF (invoices/documents.ts's plain text page).
//   * It lists every channel with its dates and proof, the applicant counts by residence status and by outcome (people:
//     the log holds one entry per applicant, AG-17-26), and every candidate with outcome and rejection reason.
//   * A candidate carries only the file's fields: name, date received, channel, residence status, outcome, rejection
//     reason. The free-text note never goes into the report.
//   * The wording is a Sample starter text until the platform's template library (PF-19c) registers the kind (P-584 (1)).
import { PDF, RenderData, type DocumentRenderPort, type RenderedDocument } from "../../../../ports/render.ts";
import { textPdf } from "../../client-money/invoices/documents.ts";

export const REPORT_TEMPLATE = "case.corporate.recruitment_report";

export type ReportChannel = { kind: string; wherePosted: string; startOn: string; endOn: string | null; activeUntilDecision: boolean; proof: number; clock: string };
export type ReportCandidate = { name: string; receivedOn: string; channel: string | null; residenceStatus: string | null; outcome: string | null; rejectionReason: string | null };

const tally = (xs: (string | null)[]) => Object.fromEntries([...xs.reduce((m, x) => m.set(x ?? "not recorded", (m.get(x ?? "not recorded") ?? 0) + 1), new Map<string, number>())].sort(([a], [b]) => a.localeCompare(b)));

/** The report's data: plain JSON, only the fields named above. */
export function reportData(f: { caseNumber: string; employer: string; stream: string; generatedOn: string; clock: string; sample: boolean; earliestComplete: string | null; latestSubmission: string | null }, channels: ReportChannel[], candidates: ReportCandidate[]): RenderData {
  return RenderData.parse({
    ...f, channels, candidates: candidates.map((c) => ({ name: c.name, receivedOn: c.receivedOn, channel: c.channel, residenceStatus: c.residenceStatus, outcome: c.outcome, rejectionReason: c.rejectionReason })),
    applicants: candidates.length, byStatus: tally(candidates.map((c) => c.residenceStatus)), byOutcome: tally(candidates.map((c) => c.outcome)),
  });
}

/** The Sample starter text of the report. */
export function reportText(data: RenderData): string {
  const d = data as Record<string, unknown> & { channels: ReportChannel[]; candidates: ReportCandidate[]; byStatus: Record<string, number>; byOutcome: Record<string, number> };
  const v = (x: unknown) => (x === null || x === undefined || x === "" ? "-" : String(x));
  return [
    "FINAL RECRUITMENT REPORT (Sample wording)", "",
    `File ${v(d.caseNumber)} · Generated ${v(d.generatedOn)}`, `Employer ${v(d.employer)}`, `Stream ${v(d.stream)}`,
    `Advertising clock: ${v(d.clock)}${d.sample ? " (Sample rule)" : ""}`, `Earliest recruitment complete: ${v(d.earliestComplete)}`, `Latest submission: ${v(d.latestSubmission)}`, "",
    `CHANNELS (${d.channels.length})`,
    ...d.channels.flatMap((c, i) => [`${i + 1}. ${c.kind} · ${c.wherePosted}`, `   ${c.startOn} to ${c.endOn ?? (c.activeUntilDecision ? "the decision" : "still posted")} · proof documents: ${c.proof} · ${c.clock}`]), "",
    `APPLICANTS: ${v(d.applicants)}`,
    `By residence status: ${Object.entries(d.byStatus).map(([k, n]) => `${k} ${n}`).join(", ") || "-"}`,
    `By outcome: ${Object.entries(d.byOutcome).map(([k, n]) => `${k} ${n}`).join(", ") || "-"}`, "",
    `CANDIDATES (${d.candidates.length})`,
    ...d.candidates.flatMap((c, i) => [`${i + 1}. ${c.name} · received ${c.receivedOn} · via ${v(c.channel)}`, `   ${v(c.residenceStatus)} · outcome ${v(c.outcome)} · rejection reason ${v(c.rejectionReason)}`]),
    "", "Kept with the LMIA file and disposed of only with it (AG-17-30; retention period: Unconfirmed: no counsel).",
  ].join("\n") + "\n";
}

/** DocumentRenderPort for the report: the text above as a PDF. */
export class RecruitmentReportDocuments implements DocumentRenderPort {
  async render(templateKey: string, data: RenderData): Promise<RenderedDocument> {
    if (templateKey !== REPORT_TEMPLATE) throw new Error(`unknown template ${templateKey}`);
    return { bytes: textPdf(reportText(RenderData.parse(data))), contentType: PDF };
  }
}
