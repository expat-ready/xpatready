// CP1-STILLNEEDED (R1.101, CR-651): the Still needed list, one component for the portal's case view and (after
// CP1-UPLOAD-STATE) the family link and an adult's own link: the same read (GET /api/link/still-needed,
// GET /api/portal/cases/:id/still-needed), drawn the same way. Each item names whose it is, what it is, the firm's note
// if any, and where it is done; `action` lets a page give an item its own door (the link opens the part or the line),
// else one line says where they are done, with no dead link (portal concept §4). Wording Sample (our own words, P-1000).
import * as React from "react";
import { STILL_NEEDED_WORDS as W, type StillNeeded, type StillNeededItem } from "../../../contracts/still-needed";
import { FoldOut } from "@/components/fold-out";

export function StillNeededList({ data, headingId = "still-needed", action }: { data: StillNeeded; headingId?: string; action?: (item: StillNeededItem) => React.ReactNode }) {
  const people = [...new Map(data.items.map((i) => [i.person.subject_id, i.person.label])).entries()];
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3" data-still-needed={data.items.length ? "items" : data.private_counts.length ? "counts" : "empty"} data-still-needed-scope={data.scope}>
      <h2 id={headingId} tabIndex={-1} className="text-lg font-semibold outline-none">{W.heading}{data.items.length ? <span className="sr-only">: {data.items.length}</span> : null}</h2>
      {data.items.length && !action ? <p className="text-sm text-text-muted" data-still-needed-where>{W.doneOn}</p> : null}
      {data.empty_words ? <p className="text-base" data-still-needed-empty>{data.empty_words}</p> : null}
      {people.map(([subject, label]) => (
        <div key={subject} className="flex flex-col gap-2" data-still-needed-person={label}>
          {people.length > 1 || data.scope === "family" ? <h3 className="text-base font-semibold" dir="auto">{label}</h3> : null}
          <ul className="flex flex-col gap-2">
            {data.items.filter((i) => i.person.subject_id === subject).map((i) => (
              <li key={i.id} className="flex flex-col gap-1 rounded-md border border-border bg-surface px-3 py-2" data-still-needed-item={i.kind} data-still-needed-id={i.id}>
                <span className="text-base font-medium [overflow-wrap:anywhere]" dir="auto">{i.label}</span>
                {i.questions.length > 1 ? (
                  <FoldOut className="text-sm" data-still-needed-questions={i.questions.length} summaryClassName="min-h-11 content-center text-text-link underline" summary="Show the questions">
                    <ul className="list-disc ps-5">{i.questions.map((q, n) => <li key={n} dir="auto">{q}</li>)}</ul>
                  </FoldOut>
                ) : null}
                {i.note ? <span className="text-sm" data-still-needed-note><span className="font-medium">From your case officer: </span><span dir="auto">{i.note}</span></span> : null}
                {action ? action(i) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {data.private_counts.length ? (
        <ul className="flex flex-col gap-1" aria-label="Private to them">
          {data.private_counts.map((p, n) => <li key={`${n}:${p.label}`} className="text-base" data-still-needed-count={p.count}>{p.words}</li>)}
        </ul>
      ) : null}
      {data.received_by_staff.length ? (
        <ul className="flex flex-col gap-1" aria-label="Done for you">
          {data.received_by_staff.map((r) => <li key={r.id} className="text-sm text-text-muted" data-still-needed-received={r.on}><span dir="auto">{r.label}</span> ({r.person.label}): {r.words}</li>)}
        </ul>
      ) : null}
    </section>
  );
}
