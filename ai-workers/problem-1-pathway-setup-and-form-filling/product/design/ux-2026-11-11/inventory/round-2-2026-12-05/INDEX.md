# Round 2 inventory (5 Dec 2026, main e9c9fd641)

One file per screen, state or dialog, from the round-2 crawl (`../../tools/round-2/`), scored with `../../01-rubric.md`. Round 1's files stay in `../` as they were. Report: `../../round-2-2026-12-05.md`. J = on the journey; new = built since 11 Nov; carried = round-1 scores kept because the counts did not change.

| Screen | Route | J | New / carried | R1 | R2 |
|---|---|---|---|---|---|
| [add-person-dialog](add-person-dialog.yaml) | `/cases/:id` | J | changed | 7 | 6.9 |
| [case-check](case-check.yaml) | `/cases/:id/review` | J | carried | 6.1 | 6.1 |
| [case-page--new-case](case-page--new-case.yaml) | `/cases/:id` | J | changed | 4.8 | 4.5 |
| [case-page--officer](case-page--officer.yaml) | `/cases/:id` | J | changed | 5 | 4.8 |
| [case-page--representative](case-page--representative.yaml) | `/cases/:id` | J | changed | 5 | 4.8 |
| [cases](cases.yaml) | `/cases` | J | carried | 7.3 | 7.3 |
| [client-question-page](client-question-page.yaml) | `/cases/:id/questionnaire?part=1` | J | changed | 6 | 5.9 |
| [client-question-page--long](client-question-page--long.yaml) | `/cases/:id/questionnaire?part=7` | J | changed | 5.3 | 5.5 |
| [client-questionnaire](client-questionnaire.yaml) | `/cases/:id/questionnaire` | J | carried | 6.6 | 6.6 |
| [client-task-list--new](client-task-list--new.yaml) | `/cases/:id/questionnaire` | J | carried | 6.6 | 6.6 |
| [open-case-dialog](open-case-dialog.yaml) | `/cases` | J | carried | 6.8 | 6.8 |
| [open-case-dialog--error](open-case-dialog--error.yaml) | `/cases` | J | carried | 6.7 | 6.7 |
| [pathway-ai-job](pathway-ai-job.yaml) | `/c/:id/jobs/:id` | J | changed | 5.6 | 5.4 |
| [pathway-forms](pathway-forms.yaml) | `/c/:id/forms` | J | carried | 6 | 6 |
| [pathway-overview](pathway-overview.yaml) | `/c/:id/overview` | J | carried | 5.6 | 5.6 |
| [pathway-questionnaires](pathway-questionnaires.yaml) | `/c/:id/questionnaires` | J | carried | 6.3 | 6.3 |
| [pathway-review](pathway-review.yaml) | `/c/:id/review` | J | carried | 6 | 6 |
| [programs](programs.yaml) | `/` | J | carried | 6.8 | 6.8 |
| [release](release.yaml) | `/release` | J | carried | 6.2 | 6.2 |
| [representative-review](representative-review.yaml) | `/cases/:id/representative-review` | J | carried | 5.7 | 5.7 |
| review-change | (not crawled) | J | carried | 7.1 | 7.1 |
| [to-review](to-review.yaml) | `/review` | J | carried | 6.5 | 6.5 |
| [to-review--approver](to-review--approver.yaml) | `/review` | J | carried | 6.4 | 6.4 |
| [activity](activity.yaml) | `/activity` |  | carried | 6.4 | 6.4 |
| [ai](ai.yaml) | `/ai` |  | carried | 7 | 7 |
| [ai-batch](ai-batch.yaml) | `/ai/:id` |  | carried | 6.7 | 6.7 |
| [answer-sheet](answer-sheet.yaml) | `/cases/:id/sheet/:id` |  | carried | 6.3 | 6.3 |
| [case-eligibility](case-eligibility.yaml) | `/cases/:id/eligibility` |  | carried | 7 | 7 |
| [case-page--client-blocked](case-page--client-blocked.yaml) | `/cases/:id` |  | carried | 7.5 | 7.5 |
| cases--empty | (not crawled) |  | carried | 7.8 | 7.8 |
| [cases--not-found](cases--not-found.yaml) | `/cases/no-such-case` |  | carried | 7.5 | 7.5 |
| [client-link](client-link.yaml) | `/link` |  | carried | 7.1 | 7.1 |
| [client-questionnaire--as-staff](client-questionnaire--as-staff.yaml) | `/cases/:id/questionnaire` |  | carried | 7.1 | 7.1 |
| [demo-inbox](demo-inbox.yaml) | `/inbox` |  | carried | n/a | n/a |
| [dialog-case-team](dialog-case-team.yaml) | `/cases/:id` |  | carried | 7.8 | 7.8 |
| [dialog-client-send-to-adult](dialog-client-send-to-adult.yaml) | `/cases/:id/questionnaire` |  | carried | 7.5 | 7.5 |
| [dialog-correct-number](dialog-correct-number.yaml) | `/cases/:id` |  | carried | 7.7 | 7.7 |
| [dialog-field-merge](dialog-field-merge.yaml) | `/library/fields/person.date_of_birth` |  | carried | 7.9 | 7.9 |
| [dialog-field-must-verify](dialog-field-must-verify.yaml) | `/library/fields/person.date_of_birth` |  | carried | 5.9 | 5.9 |
| [dialog-keep-private](dialog-keep-private.yaml) | `/cases/:id` |  | carried | 7.7 | 7.7 |
| [dialog-send-link](dialog-send-link.yaml) | `/cases/:id` |  | carried | 7.6 | 7.6 |
| [field-page](field-page.yaml) | `/library/fields/person.date_of_birth` |  | carried | 5.9 | 5.9 |
| [lib-checks](lib-checks.yaml) | `/library/checks` |  | carried | 6.8 | 6.8 |
| [lib-documents](lib-documents.yaml) | `/library/documents` |  | carried | 6.8 | 6.8 |
| [lib-fields](lib-fields.yaml) | `/library/fields` |  | carried | 6.8 | 6.8 |
| lib-fields--empty | (not crawled) |  | carried | 7.9 | 7.9 |
| [lib-forms](lib-forms.yaml) | `/library/forms` |  | carried | 6.4 | 6.4 |
| [lib-rules](lib-rules.yaml) | `/library/rules` |  | carried | 6.8 | 6.8 |
| [lib-sections](lib-sections.yaml) | `/library/sections` |  | carried | 6.8 | 6.8 |
| not-found | (not crawled) |  | carried | 7.8 | 7.8 |
| [pathway-documents](pathway-documents.yaml) | `/c/:id/documents` |  | carried | 6.8 | 6.8 |
| [pathway-overview--approver](pathway-overview--approver.yaml) | `/c/:id/overview` |  | carried | 5.6 | 5.6 |
| [pathway-preview](pathway-preview.yaml) | `/c/:id/preview` |  | carried | 6.3 | 6.3 |
| [pathway-preview--studio](pathway-preview--studio.yaml) | `/c/:id/preview?view=studio` |  | carried | 6.5 | 6.5 |
| [pathway-sources](pathway-sources.yaml) | `/c/:id/sources` |  | carried | 6 | 6 |
| [pathway-tests](pathway-tests.yaml) | `/c/:id/tests` |  | carried | 6.8 | 6.8 |
| programs--empty | (not crawled) |  | carried | 8.2 | 8.2 |
| [programs--story](programs--story.yaml) | `/` |  | carried | 6.8 | 6.8 |
| release--empty | (not crawled) |  | carried | 7.8 | 7.8 |
| [release--story](release--story.yaml) | `/release` |  | carried | 6.2 | 6.2 |
| [releases](releases.yaml) | `/releases` |  | carried | 7.1 | 7.1 |
| [releases--story](releases--story.yaml) | `/releases` |  | carried | 7 | 7 |
| [review-edition](review-edition.yaml) | `/review/edition/:id` |  | carried | 6.6 | 6.6 |
| [structure](structure.yaml) | `/structure` |  | carried | 6 | 6 |
| [studio--as-case-staff](studio--as-case-staff.yaml) | `/` |  | carried | 7.7 | 7.7 |
| to-review--empty | (not crawled) |  | carried | 7.9 | 7.9 |
| [to-review-proposals](to-review-proposals.yaml) | `/review/proposals?group=combination%3A:id` |  | carried | 6.5 | 6.5 |
| [account](account.yaml) | `/account` |  | new |  | 6.9 |
| [account-availability](account-availability.yaml) | `/account/availability` |  | new |  | 6.9 |
| [account-licence](account-licence.yaml) | `/account/licence` |  | new |  | 6.9 |
| [account-notifications](account-notifications.yaml) | `/account/notifications` |  | new |  | 6.8 |
| [billing](billing.yaml) | `/settings/billing` |  | new |  | 6.4 |
| [book](book.yaml) | `/book/sample-firm` |  | new |  | 7.5 |
| [book-type](book-type.yaml) | `/book/sample-firm/sample-free-consultation` |  | new |  | 7.3 |
| [case-page--signed-in](case-page--signed-in.yaml) | `/cases/:id` |  | new |  | 4.8 |
| [cases-client-portal](cases-client-portal.yaml) | `/cases/clients/user-P` |  | new |  | 6.4 |
| [client-link--new](client-link--new.yaml) | `/link` |  | new |  | 6.4 |
| [client-record](client-record.yaml) | `/clients/:id` |  | new |  | 6.3 |
| [clients](clients.yaml) | `/clients` |  | new |  | 6.8 |
| [console-analytics](console-analytics.yaml) | `/system/analytics` |  | new |  | 6.2 |
| [console-banner](console-banner.yaml) | `/system/banner` |  | new |  | 6.2 |
| [console-firms](console-firms.yaml) | `/system/firms` |  | new |  | 7.3 |
| [console-integrations](console-integrations.yaml) | `/system/integrations` |  | new |  | 6.2 |
| [console-maintenance](console-maintenance.yaml) | `/system/maintenance` |  | new |  | 7.3 |
| [console-privacy-breaches](console-privacy-breaches.yaml) | `/system/privacy/breaches` |  | new |  | 7.3 |
| [console-privacy-holds](console-privacy-holds.yaml) | `/system/privacy/holds` |  | new |  | 7.3 |
| [console-privacy-requests](console-privacy-requests.yaml) | `/system/privacy/requests` |  | new |  | 7.3 |
| [console-security](console-security.yaml) | `/system/security` |  | new |  | 7.3 |
| [console-staff](console-staff.yaml) | `/system/staff` |  | new |  | 6.2 |
| [console-support](console-support.yaml) | `/system/support` |  | new |  | 7.3 |
| [console-templates](console-templates.yaml) | `/system/templates` |  | new |  | 6.2 |
| [fo-bookings](fo-bookings.yaml) | `/front-office/bookings` |  | new |  | 6.8 |
| [fo-duplicates](fo-duplicates.yaml) | `/front-office/duplicates` |  | new |  | 6.8 |
| [fo-leads](fo-leads.yaml) | `/front-office/leads` |  | new |  | 6.8 |
| [fo-pipeline](fo-pipeline.yaml) | `/front-office/pipeline` |  | new |  | 6.8 |
| [fo-set-booking-types](fo-set-booking-types.yaml) | `/front-office/settings/booking-types` |  | new |  | 6.9 |
| [fo-set-retainers](fo-set-retainers.yaml) | `/front-office/settings/retainer-templates` |  | new |  | 6.9 |
| [fo-set-timings](fo-set-timings.yaml) | `/front-office/settings/timings` |  | new |  | 6.9 |
| [fo-set-web-form](fo-set-web-form.yaml) | `/front-office/settings/web-form` |  | new |  | 6.9 |
| [home](home.yaml) | `/home` |  | new |  | 5.9 |
| [legal-terms](legal-terms.yaml) | `/legal/terms` |  | new |  | 4.5 |
| [money-exports](money-exports.yaml) | `/money/exports` |  | new |  | 6.9 |
| [money-getting-paid](money-getting-paid.yaml) | `/money/settings/getting-paid` |  | new |  | 6.9 |
| [money-invoices](money-invoices.yaml) | `/money/invoices` |  | new |  | 6.8 |
| [money-payments](money-payments.yaml) | `/money/payments` |  | new |  | 6.8 |
| [money-to-move](money-to-move.yaml) | `/money/to-move` |  | new |  | 5.9 |
| [money-trust](money-trust.yaml) | `/money/trust` |  | new |  | 5.9 |
| [pf-activity-log](pf-activity-log.yaml) | `/platform/activity-log` |  | new |  | 6.5 |
| [pf-advanced](pf-advanced.yaml) | `/platform/advanced` |  | new |  | 6.5 |
| [pf-branding](pf-branding.yaml) | `/platform/branding` |  | new |  | 6.9 |
| [pf-complaints](pf-complaints.yaml) | `/platform/complaints` |  | new |  | 6.8 |
| [pf-custom-fields](pf-custom-fields.yaml) | `/platform/custom-fields` |  | new |  | 6.8 |
| [pf-firm-profile](pf-firm-profile.yaml) | `/platform/firm-profile` |  | new |  | 6.9 |
| [pf-import](pf-import.yaml) | `/platform/import` |  | new |  | 6.8 |
| [pf-licences](pf-licences.yaml) | `/platform/licences` |  | new |  | 6.8 |
| [pf-offices](pf-offices.yaml) | `/platform/offices` |  | new |  | 6.8 |
| [pf-reports](pf-reports.yaml) | `/platform/reports` |  | new |  | 6.8 |
| [pf-security](pf-security.yaml) | `/platform/security` |  | new |  | 6.9 |
| [pf-support](pf-support.yaml) | `/platform/support` |  | new |  | 6.8 |
| [pf-team](pf-team.yaml) | `/platform/team` |  | new |  | 7 |
| [pf-template](pf-template.yaml) | `/platform/templates/sales.lead.follow_up` |  | new |  | 6.9 |
| [pf-templates](pf-templates.yaml) | `/platform/templates` |  | new |  | 6.8 |
| [pf-terms](pf-terms.yaml) | `/platform/terms` |  | new |  | 6.9 |
| [pricing](pricing.yaml) | `/pricing` |  | new |  | 6.9 |
| [sign-in](sign-in.yaml) | `/sign-in` |  | new |  | 6.2 |
| [sign-up](sign-up.yaml) | `/sign-up` |  | new |  | 6.6 |
| [staff-signin-card](staff-signin-card.yaml) | `/platform/team` |  | new |  | 6.8 |
| [start](start.yaml) | `/start` |  | new |  | 7.1 |
| [tasks](tasks.yaml) | `/tasks` |  | new |  | 6.8 |

Not crawled in round 2: `review-change` (no library change waits on today's checkpoint), `demo-inbox` (scaffolding, not scored), `client-question-page--error` (crawled; round 1 had no file for it). The case-page dialogs were crawled too early to show the dialog: their files carry counts of the page behind, and their round-1 scores (round-2-2026-12-05.md §9).
