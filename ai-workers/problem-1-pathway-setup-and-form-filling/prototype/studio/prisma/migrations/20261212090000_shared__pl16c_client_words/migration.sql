-- PL-16c CLIENT-WORDS AS RELEASE CONTENT (BACKLOG row PL-16c, CR-363; Lead 62's ruling on #5900 I1,
-- product/screens/PL-16-client-words/challenge.md; P-473 (2), P-170). Client wording and IRCC's three country lists
-- become library content that a release freezes, so a case pinned to a release keeps them when the seed changes.
-- Additive: four new columns on section_question, two on answer_list, their checks. No row, table or function changes;
-- every new column starts NULL, so every existing placement and list reads as before.
--   * section_question.client_question_text: the question in the client's words, a template ({you} {your} {them}
--     {yourself} read "they" "their" "them" "themselves" when the client answers for someone else). Seeded DRAFTED from
--     engine/runtime/client-words.ts DRAFTED (api/src/client-words-release.ts); a person accepts it (ACCEPTED), which saves
--     a draft version of the placement; only an ACCEPTED wording goes into a release (engine/snapshot.ts).
--   * client_words_status: NULL (no client wording) · DRAFTED · ACCEPTED; client_words_by, client_words_at: who accepted
--     it and when (set exactly when ACCEPTED).
--   * answer_list.for_fact: the fact a list answers when its field has no list of its own (IRCC's country lists:
--     person.birth_country, person.citizenship, person.passport_country_of_issue); one version per form edition.
--   * answer_list.source_note: where the list comes from (form edition, URL, sha256, date read; P-170).
-- Runs again safely (IF NOT EXISTS; each check dropped before it is added). Rollback: rollback.sql in this folder.
-- Stamp: 20261212090000, after main's newest (20261211120000, SA4-TAXNUM).
ALTER TABLE "section_question" ADD COLUMN IF NOT EXISTS "client_question_text" TEXT;
ALTER TABLE "section_question" ADD COLUMN IF NOT EXISTS "client_words_status" TEXT;
ALTER TABLE "section_question" ADD COLUMN IF NOT EXISTS "client_words_by" TEXT;
ALTER TABLE "section_question" ADD COLUMN IF NOT EXISTS "client_words_at" TIMESTAMPTZ;
ALTER TABLE "section_question" DROP CONSTRAINT IF EXISTS "section_question_client_words";
-- Each branch starts with IS NOT NULL tests, so it is true or false, never NULL (break m6: a NULL branch passed a CHECK).
-- The wording holds no control, zero-width, direction or blank-filler character (break M1).
ALTER TABLE "section_question" ADD CONSTRAINT "section_question_client_words" CHECK (
  ("client_words_status" IS NULL AND "client_question_text" IS NULL AND "client_words_by" IS NULL AND "client_words_at" IS NULL)
  OR ("client_words_status" IS NOT NULL AND "client_question_text" IS NOT NULL
      AND btrim("client_question_text") <> '' AND char_length("client_question_text") <= 300
      AND "client_question_text" !~ '[[:cntrl:]\u00ad\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufeff\uffa0]'
      AND (("client_words_status" = 'DRAFTED' AND "client_words_by" IS NULL AND "client_words_at" IS NULL)
        OR ("client_words_status" = 'ACCEPTED' AND "client_words_by" IS NOT NULL AND btrim("client_words_by") <> '' AND "client_words_at" IS NOT NULL))));

ALTER TABLE "answer_list" ADD COLUMN IF NOT EXISTS "for_fact" TEXT;
ALTER TABLE "answer_list" ADD COLUMN IF NOT EXISTS "source_note" TEXT;
ALTER TABLE "answer_list" DROP CONSTRAINT IF EXISTS "answer_list_for_fact";
ALTER TABLE "answer_list" ADD CONSTRAINT "answer_list_for_fact" CHECK (
  ("for_fact" IS NULL OR "for_fact" ~ '^[a-z]+\.[a-z0-9_]+$')
  AND ("source_note" IS NULL OR (btrim("source_note") <> '' AND char_length("source_note") <= 1000)));
CREATE INDEX IF NOT EXISTS "answer_list_for_fact_idx" ON "answer_list" ("workspace_id", "for_fact");
