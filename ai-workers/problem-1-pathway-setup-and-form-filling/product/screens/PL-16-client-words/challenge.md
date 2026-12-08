# PL-16 challenge: client wording and IRCC's country lists as release content (fresh review I1)

The builder of PL-16 (screens lane) wrote this on 8 Dec 2026, on PR #5900. It answers the fresh reviewer's I1 on cb330a5a7a3baa7399e71a63cd6fc67997c858d0 (`review-fresh.md`). It is for the tech lead to accept or reject; the builder does not settle it.

## What the reviewer found
STANDARDS §3.1 ("content is data, never constants"), §3.7 ("released means frozen; cases pin the release they started on") and §3.8 ("a person accepts; only release publishes"). Two kinds of content are engine constants, read at render time rather than from the case's pinned release:
* the 43 drafted client wordings (`engine/runtime/client-words.ts` `DRAFTED`);
* IRCC's three country lists (`engine/runtime/country-lists.ts`, generated from IMM 5257 (09-2023)).

The UX plan (`design/ux-2026-11-11/03-plan-to-9.md` UX-10 and UX-11) builds both as data.

## What PL-16 changed in answer (the reviewer's option 2, first half)
* **An author's wording wins.** When a placement carries an author's `question_text`, as published in the release, that wording reaches the client; the drafted table never overrides it. Code: `clientQuestion(…, { authored: q.asked })`. Test: "an author's question wording wins over the drafted table", with its fail case.
* So the drafted table is used only where no person has written a question for the fact. It is the fallback, as the rule-made wording is for the other 288 questions.

## What PL-16 does not change, and why (for the tech lead's decision)
* **The country lists stay generated constants.** Pinning them "by the release's form edition" was tried on paper: every release snapshot names each form's edition and sha256. However, the lists are read from IMM 5257, and three of the five configured pathways (spousal sponsorship, PNP Express Entry, study permit outside) do not file IMM 5257. Pinning by that edition would take the pick lists away exactly where the row asks for them. True pinning needs the lists inside the release (the `country` answer list the snapshot already has, `case.ts` `countries`, empty on every release today). That is a release-content and library change, a different row's size.
* **Accepting a drafted wording and publishing it in the release** needs a place for client wording on the placement or the field, an accept step and the release carrying it. That is likewise a schema and library-screen change.
* Today's risk is small and named:
  * A list or wording change reaches open cases at the next deploy, as any engine change does today.
  * The country lists change only when IRCC issues a new IMM 5257 edition and the generator is re-run (its `--check` fails until then).
  * The client always has the form's own words one tap away ("Why we ask"); staff views keep IRCC wording unchanged.

## Recommendation (one line for the Lead)
Accept the deviation for PL-16 ("client wording and the three country lists are generated engine content until the release carries them; an author's wording already wins"). Add a follow-up row: "PL-16c CLIENT-WORDS AS RELEASE CONTENT". That row would:
* put client wording on the placement (seeded from `DRAFTED`; a person accepts; release publishes);
* put the country lists on the release's `country` answer list (seeded from `tools/country-lists.mjs`, one list per form edition);
* have cases read both from their pinned release.

Done when: a case pinned to an older release keeps its wording and lists after the seed changes.

## Tech lead's ruling
**Accepted (Lead 62, 8 Dec 2026 08:4x IST, on PR #5900, comment https://github.com/expat-ready/xpatready/pull/5900#issuecomment-7504275184):** "Accept the deviation for PL-16. Client wording and IRCC's three country lists stay generated engine content until the release carries them; an author's published question wording already wins (test included)." The Lead adds the follow-up row PL-16c CLIENT-WORDS AS RELEASE CONTENT to BACKLOG in their next records commit.
