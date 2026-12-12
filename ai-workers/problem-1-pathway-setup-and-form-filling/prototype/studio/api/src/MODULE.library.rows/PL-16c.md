Entry points: `POST /api/library/fields/:key/client-words` (the author accepts a placement's client wording, PL-16c); `seedReleaseContent` (library-client-words-seed.ts)
Tables: sectionQuestion (client_question_text, client_words_status, client_words_by, client_words_at), answerList (for_fact, source_note)
Tests: `tests/check_pl16c_release_words.ts`
