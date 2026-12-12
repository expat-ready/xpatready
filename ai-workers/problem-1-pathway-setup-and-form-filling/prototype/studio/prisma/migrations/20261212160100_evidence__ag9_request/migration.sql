-- AG9-REQUEST (BACKLOG row AG9-REQUEST, R1.63; AG-9-6, AG-9-8, AG-9-9, AG-9-63; schema file prisma/schema/evidence.prisma,
-- the case-side baton): a request's due date and an "Other" document the case officer names for one person.
-- Additive: two nullable columns on checklist_line and their checks. No row, function, policy or other table changes.
--   * due_on: the date the person is asked to send the document by (the latest request's), a calendar date.
--   * other_name: an "Other" line's name in the officer's words; such a line's document_type is "other:<uuid>", and only
--     such a line has a name (a check).
-- Existing rows keep null in both (no data statement runs). Rollback: rollback.sql in this folder.
-- Stamp: 20261212160100, after main's newest (20261212160000_shared__rq07_case_links); first stamped 20261212110000, then 20261212150100, then 20261212150200.
ALTER TABLE "checklist_line" ADD COLUMN "due_on" DATE, ADD COLUMN "other_name" TEXT;
ALTER TABLE "checklist_line" ADD CONSTRAINT "checklist_line_other_name_check" CHECK (
  ("other_name" IS NULL) = ("document_type" NOT LIKE 'other:%') AND ("other_name" IS NULL OR char_length("other_name") BETWEEN 1 AND 120));
