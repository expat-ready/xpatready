Entry points: AG9-REQUEST (R1.63): the Documents panel line menu's "Request…" / "Request again…" / "Change due date…" open a due-date dialog (`checklist.tsx` RequestDialog); per person, "Request all missing" and "Add other document…" (`data-request-all`, `data-add-other`); a requested line shows "Due <date>" (`data-due-on`).
Tests: AG9-REQUEST: `tests/check_ag9_request_browser.ts`.
