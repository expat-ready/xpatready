Entry points: `cases.tsx` routes `/cases/:id/eligibility` to the case itself (`/cases/:id`); the case check card and page (`eligibility.tsx`, `eligibility-scores.tsx`) are removed (P-1095 (3), CR-283; AG07-D49). The engine and `/api/runtime/cases/:id/assessments` stay.
Tests: `tests/check_elig_off_case_browser.ts`
