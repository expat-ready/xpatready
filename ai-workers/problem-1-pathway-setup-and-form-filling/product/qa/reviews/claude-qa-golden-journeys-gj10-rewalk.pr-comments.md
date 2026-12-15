Diff-only reviewer (fresh context, 15 Dec), checked against the app code at the head:
- The new c2 drives the screens #7146 built. It opens the case's Details (`[data-case-details] summary`) and finds the switch by `getByRole("switch", { name: "Client portal" })`. It reads Off, presses it, and waits for `data-case-portal-switch="on"`. Then Settings › Advanced (`/platform/advanced`) must show "Client portal for new cases".
- It is still a real pass/fail line: `switchSeen && offBefore && onAfter && defaultSeen`.
- The API PUT is gone. A read-only GET asserts portalOn and setOnCase.
- No other line changed; the check still has 24 lines.
- BUGS.md loses only the QA-1265 row.
- The report quotes the old and new lines word for word, keeps GJ10 as parts missing (12/15), and names no person.

Reviewer: Approve 3eae0fcece927f39d45379451491dcc847c77372
