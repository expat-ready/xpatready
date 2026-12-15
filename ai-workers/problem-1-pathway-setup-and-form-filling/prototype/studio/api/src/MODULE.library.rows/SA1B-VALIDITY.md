Entry points: `POST /api/library/document-types/:key/defaults` (SA1B-VALIDITY): `expiry_reference` (SUBMISSION | END_OF_STAY), optional, cited and approved like the other defaults; in the snapshot only when set.
Tables: documentType (SA1B-VALIDITY: `expiry_reference`; a check in SQL, and a non-draft version with it carries its citation).
Tests: tests/check_sa1b_validity.ts.
