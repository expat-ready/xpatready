// QA-335 (C7.7, EXPERIENCE plain short words): a copy's "To write by hand" list says each question once. A check-box
// group (IMM 5645's "type of temporary residence application": Visitor, Student, Worker, Other) is one question with a
// box per choice; listing it once per box repeated the same words five times. One line per question and reason, naming
// its boxes by their printed captions. Ready to file keeps one line per box (the tech lead's ruling on #1317: a pass
// for one box never covers another); this is only the copy's list. Pure: tests/check_forms_minor_batch_f2.ts.

export type ByHandBox<W extends string | null = string | null> = { label: string; why: W; caption?: string | null };

/** One entry per question (label) and reason, in first-seen order; when a question has more than one box, the boxes'
 *  own captions follow its label ("…: its form fields Visitor, Student, Worker, Other"). */
export function byHandLines<W extends string | null>(boxes: ByHandBox<W>[]): { label: string; why: W }[] {
  const groups = new Map<string, { label: string; why: W; captions: string[]; n: number }>();
  for (const b of boxes) {
    const k = `${b.label}\u0000${b.why ?? ""}`;
    const g = groups.get(k) ?? { label: b.label, why: b.why, captions: [], n: 0 };
    g.n++;
    const c = (b.caption ?? "").trim();
    if (c && c !== b.label && !g.captions.includes(c)) g.captions.push(c);
    groups.set(k, g);
  }
  return [...groups.values()].map((g) => ({ label: g.n > 1 && g.captions.length > 1 ? `${g.label}: its form fields ${g.captions.join(", ")}` : g.label, why: g.why }));
}

/** The copy's "To write by hand" list from its filled result (fill-case.ts copyOf): each "by hand" form field under its
 *  question's label (else its own caption, else "A form field"), one line per question and reason (fresh review I-1:
 *  the call site itself is tested, tests/check_forms_minor_batch_f2.ts). */
export function copyByHand(result: { box?: string; fact: string | null; result: string; why: string | null }[], stored: { box: string; caption?: string | null }[], labelOf: (fact: string) => string | undefined, plainWhy: (why: string | null) => string): { label: string; why: string }[] {
  const captionOf = new Map(stored.map((b) => [b.box, (b.caption ?? "").trim()] as const));
  return byHandLines(result.filter((b) => b.result === "by hand").map((b) => ({ label: (b.fact && labelOf(b.fact)) || captionOf.get(b.box ?? "") || "A form field", why: plainWhy(b.why), caption: captionOf.get(b.box ?? "") ?? null })));
}
