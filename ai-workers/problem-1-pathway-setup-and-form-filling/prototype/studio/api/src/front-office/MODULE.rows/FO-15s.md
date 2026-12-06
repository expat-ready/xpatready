Entry points: FO-15s: `GET /api/front-office/prospects` rows add `assessmentBadge` (the subject person's badge word, for a reader with `agent/assessment:view`, else null; one batch read, `assessment/service.ts` `badgesOf`); `GET …/assessment/history` adds `current` (the current run of each program, whole, whatever page it is on).
Tests: tests/check_fo15s_assessment_browser.ts
