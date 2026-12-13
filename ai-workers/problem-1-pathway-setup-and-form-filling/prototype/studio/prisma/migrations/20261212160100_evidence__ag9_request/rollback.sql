-- AG9-REQUEST rollback: drops the due date and the "Other" name (and its check) from checklist_line. "Other" lines, if
-- any were made, stay as rows with no name; delete them first if they must go.
ALTER TABLE "checklist_line" DROP CONSTRAINT IF EXISTS "checklist_line_other_name_check";
ALTER TABLE "checklist_line" DROP COLUMN IF EXISTS "other_name", DROP COLUMN IF EXISTS "due_on";
