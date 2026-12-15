Entry points: `GET|POST /api/runtime/filings/:id/target-filing-date` (`document-validity.ts`, SA1B-VALIDITY): a filing's target filing date, staff of the case's firm, audited, read-only once submitted; readiness (`flagWarningsOf`) checks a type's reference day against it and the requested end of stay (`samples/stay-validity.json`, Sample), and the submission record keeps a `{ validity }` entry in `filed_facts`.
Tables: filing (SA1B-VALIDITY: `target_filing_on`).
Tests: tests/check_sa1b_validity.ts.
