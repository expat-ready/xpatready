# Concept addendum: Sales tax numbers on Plan and billing (SA4-TAXNUM, R1.21; SA-4-60, -61; QA-1068)

Addendum to concept pf-5s-saas r2, S6 Plan and billing. For the tech lead's approval on the PR (the row says "new screen part: yes (concept addendum)"). Wording Sample; what an invoice must carry: Unconfirmed: no counsel.

**Job.** A Canadian firm's Owner records the firm's GST/HST number (and QST number with a Quebec address), or declares it is not registered, so our invoices carry it.

**Where.** One section, "Sales tax numbers", under "Business address" on `/settings/billing`. Not shown to a firm outside Canada.

**States.**
* No address yet: "Add your business address first: which numbers you need depends on your province." No edit button.
* Nothing recorded: a warning "Not recorded yet." under the line "… Needed before your first invoice." The Owner sees "Add numbers"; others also read "Only your firm's Owner can change these."
* Recorded: the numbers (GST/HST; QST when Quebec or given) or "Your firm declared it is not registered …"; the Owner sees "Edit".
* Editing (inline form, no dialog): a "My firm is not registered for GST/HST or QST" checkbox first; unticked, the GST/HST field (hint: the CRA's format, "123456789 RT 0001") and the QST field (required for Quebec, else optional; hint marks its format Sample). Save numbers / Cancel.
* Refused: each field's server words on the field, "Not saved — Please check: …", focus on the first refused field.
* Saved: "Saved. Your numbers appear on your next invoice; invoices already issued keep the numbers they were issued with." takes focus.

**Rules.** Format only (no registry check). Owner only (agent/subscription:cancel); Admin reads. Each change one audit line with before and after; applies from the next invoice.

**Not in this addendum (question for the tech lead on the PR).** The card step is not blocked until numbers are recorded (an Admin, who may add the card, cannot record them); our Super Admin's change from the system console is not built.

**Tests.** `tests/check_sa4_taxnum.ts`, `tests/check_sa4_taxnum_browser.ts` (keyboard, axe-core, 1440 and 390 px).
