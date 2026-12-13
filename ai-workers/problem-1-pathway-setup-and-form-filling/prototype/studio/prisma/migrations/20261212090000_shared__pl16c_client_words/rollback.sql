-- PL-16c rollback (one transaction, after the code that reads these columns is rolled back): drops the six columns,
-- their checks and the index. The seeded country-list rows stay as ordinary answer lists; drafted and accepted client
-- wordings are lost (released cases keep theirs: a release's snapshot is frozen JSON).
BEGIN;
DROP INDEX IF EXISTS "answer_list_for_fact_idx";
ALTER TABLE "answer_list" DROP CONSTRAINT IF EXISTS "answer_list_for_fact";
ALTER TABLE "answer_list" DROP COLUMN IF EXISTS "source_note";
ALTER TABLE "answer_list" DROP COLUMN IF EXISTS "for_fact";
ALTER TABLE "section_question" DROP CONSTRAINT IF EXISTS "section_question_client_words";
ALTER TABLE "section_question" DROP COLUMN IF EXISTS "client_words_at";
ALTER TABLE "section_question" DROP COLUMN IF EXISTS "client_words_by";
ALTER TABLE "section_question" DROP COLUMN IF EXISTS "client_words_status";
ALTER TABLE "section_question" DROP COLUMN IF EXISTS "client_question_text";
COMMIT;
