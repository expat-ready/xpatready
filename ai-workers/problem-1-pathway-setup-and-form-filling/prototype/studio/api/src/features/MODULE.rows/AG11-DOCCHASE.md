Entry points: AG11-DOCCHASE (R1.63): `case-document-chase.ts` registers the two fixed document messages on the automatic-message registry at start-up, and DocumentChase's chase handler and outbox sweep once MessagePort is bound (NotificationPort optional).
Tests: AG11-DOCCHASE: `tests/check_ag11_docchase.ts`.
