# FO-11u build review, round 1 (L-11u part 1: the contract)

Reviewer: a fresh context that did not build this. Branch `claude/dreamy-wright-rouyv8`, head `06e9216b52350e8808dbd50736da0c25265534d0`, base `origin/main` `2d1917211f`. Read: `git diff origin/main...HEAD` (4 files), the PR body `qa/reviews/claude-dreamy-wright-rouyv8.pr-body.md`, the approved concept `screens/fo-11u-whatsapp/concept.md` (§3, §5, §6, §6b), and #5791 at `origin/claude/runtime-fo11-connect` head `9b432599ec` (`routes.ts`, `accounts.ts` WhatsAppView, `contact.ts` ContactView/WordingPanel, `prisma/schema/front-office-whatsapp.prisma` FoWhatsAppStatus). The PR is not risky under REVIEW.md §5: no money, permissions, schema, migration or CI.

**Summary: 2 Important, 3 Nit, 0 Pre-existing.**

## What I ran
* `npx tsx tests/check_fo11u_contract.ts` (node v24.21.0): 19/19, exit 0.
* The PR body's mutation (`&& !!c.wording` removed from `buttonsOf`): 18/19, exit 1. It fails on the line the body names. **The mutation line is honest.**
* Extra mutant: `&& !!c.numberDisplay` removed from `buttonsOf`. It passes 19/19 and is not caught (Nit 1).
* Extra mutant: Connected given a step. It fails on the BR-3 pass line, so the "no step" behaviour is pinned (Important 1).
* No browser walk, no D1-D20 scores and no BIC (best-in-class) table: nothing visible changes and nothing imports `contract.ts`. Journey score: N/A, because there is no journey to walk.

## Check 1: the zod shapes against #5791, field by field
* `Panel` matches `WhatsAppPanel = WhatsAppView & { available, appId }`: all 15 fields have the same name, nullability and type. `status` is `CONNECTED|FAILED|null`, which is also the Prisma enum `FoWhatsAppStatus`. `dataRegion` is `string|null` against the API's `"CA"|null`: wider, so it never refuses a real answer. The no-service answer (`routes.ts` view, `available:false, appId:null`) also parses.
* `WordingPanel` and `Wording` match `WordingPanel`/`WordingView` (`id, version, text, publishedAt, publishedBy`).
* `Contact` matches `ContactView`: `numberDisplay`, `optIn{at, version|null, how|null, howWords|null, by}`, `stopped{at, via STOP|STAFF|OTHER}`, `offReason{code, at|null, words}`, `wording{id, version, text}|null`, `canRecord`, `canStop`. All 9 `OffCode` values match, and so does `HOW`.
* The paths and keys match `routes.ts`: `MANAGE_KEY`, `READ_KEY`, `RECORD_KEY`, `/front-office/whatsapp{,/connect,/templates,/opt-in-wording}` and `…/people/:id/whatsapp/contact`.
* **No mismatch found.** #5791 still sends these shapes at its current head.

## Check 4: scope
This PR is only the contract and a Node check. It adds no route, menu, page or API line. Concept §6b names `contract.ts` as scaffolding "never bound in the app" until #5791 merges, so it fits the brief ("build only what does not depend on it"). The risk is that #5791 renames a field before it merges. The body raises this as Question 2, and a rename would be a one-file change.

## Findings

**Important 1: the BR-3 helper drops the concept's Connected step, and the body does not name the difference.** Bug class: unnamed concept deviation.
* Where: `web/src/modules/front-office/whatsapp/contract.ts:71` (`step: null` for Connected) and `:63` (the `Said.step` type allows only `CONNECT|RECONNECT`). The test pins it at `tests/check_fo11u_contract.ts` (the BR-3 pass line: `s[2].step === null`).
* The problem: concept BR-3 says "Connected → Check again, Disconnect… under More". The body's "Where it differs from the concept" lists three differences (no PENDING, no token hint, `available:false`) but not this one. #5791 has no connection-check route. The nearest is `POST templates/sync`, which marks a revoked token FAILED, and concept BR-4 says "no Sync now here". So the deviation may be right, but it is not stated, and the test fixes it as intended behaviour.
* Fix: either add a fourth bullet to the body's differences and a comment at `:71` (for example "no Check again: #5791 has no check route; Disconnect is the section's own control"), or model the step (`"CHECK"`, wired to `templates/sync`) and update the test.

**Important 2: the Done when claims a pass and a fail for BR-9, but BR-9 has only a pass.** Bug class: claim not proved by test.
* Where: `tests/check_fo11u_contract.ts:65`. The one BR-9 line is labelled "pass" and checks two titles. No line is labelled "BR-9 fail", yet the body's Done when says "a pass and a fail for each of BR-3, BR-4, BR-5, BR-7, BR-8, BR-9 and BR-11".
* Fix: add the fail that concept §6 names for BR-9 ("Read-only sees the line without buttons"). For example, a `Contact` with `optIn` set and `canRecord:false, canStop:false` (a viewer without `agent/prospect:edit`) gives `buttonsOf` neither button, while `optInLine` still returns the line. With that line the count becomes 20/20.

**Nit 1: the BR-7 fail line does not test the screen's own number term.** Bug class: test proves nothing.
* Where: `tests/check_fo11u_contract.ts:54,57`. The `noNumber` fixture takes `canRecord:false` from `base`, so `!buttonsOf(noNumber).record` holds whatever `buttonsOf` does with `numberDisplay` (`contract.ts:99`). Removing `&& !!c.numberDisplay` passes 19/19.
* Fix: give `noNumber` `canRecord: true`, which is the same "never widens the server" shape as the wording line.

**Nit 2: `carriesCode` claims to catch "the key version", but only catches the literal word `keyVersion`.** Bug class: check narrower than its name.
* Where: `contract.ts:105` (docstring and regex) and the BR-11 pass label at `tests/check_fo11u_contract.ts:68`.
* The problem: a sentence such as "key version 1" or a wording id (a UUID, which BR-11 also bans) passes the check.
* Fix: also check against `p.keyVersion` and a UUID pattern, or narrow the docstring and test label to what the check does.

**Nit 3: the helpers' wording drifts from concept §5 and §4 without a note.** Bug class: copy drift (rule 99, wording).
* Where: `contract.ts:70`. It says "Nothing goes by WhatsApp until you reconnect"; the concept says "Reminders go by email until you reconnect". The concept line belongs to part 2, so the change is defensible, but say so.
* Where: `:68`. It says "your firm's own WhatsApp Business account"; the concept has no "own".
* Where: `:77`. "No templates yet." leaves out the concept's "Create them in WhatsApp Manager; approved ones appear here."
* Fix: match §5 and §4, or note the differences in the body.

## Questions (left-out work, REVIEW.md §1)
1. **The templates list has no shape in `contract.ts`.** #5791 serves `GET /api/front-office/whatsapp/templates` → `{templates:[{name, language, status, category, bodyParams, namedParams, body, syncedAt}]}` (`accounts.ts:210-213`). BR-4's list (name, language, category, status in words) needs it. The body's plan does not name it. Add it to the sections PR, or name it here.
2. **The request bodies and the 409 answers are not mirrored yet.** These are `ConnectBody`, `PublishBody {locale, text, baseVersion}`, `OptInBody {wordingId, how}`, and the 409 answers `STALE_VERSION` (with `current`), `WORDING_CHANGED`, `NO_NUMBER` and `NUMBER_STOPPED`. They belong in the sections PR, but the body's plan should list them so they are not missed.

Verdict: Changes 06e9216b52350e8808dbd50736da0c25265534d0
