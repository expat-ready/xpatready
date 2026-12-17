# SIGNUP-SOON, review round 3 (diff only)

Allowed by the tech lead's `Lead allows round 3:` comment on PR #7523. Head 7b6974ce0630bf438dcc07956590bcb862c07daa; read only
`git diff f1e7766327..7b6974ce06` (the push after the round 2 Approve, REVIEW.md §6, P-293).

**0 Important, 0 Nit, 0 Pre-existing**

* dbba4e9c29 adds records only (screens/SIGNUP-SOON/review.md round 2, break-report.md, this branch's pr-body and
  pr-comments). No app code.
* 7b6974ce06 is a root-cause fix for CI `types` (TS2835): the test no longer pulls `signup/api.ts` (which has an
  extensionless relative import) into the API type-check. The two words move unchanged, with their comment, to the new
  import-free `web/src/modules/platform/signup/soon.ts:5-6`; `signup-page.tsx:16` imports them from `./soon`;
  `tests/check_signup_soon.ts:17` imports `soon.ts`. `git diff origin/main...7b6974ce06 -- signup/api.ts` is empty, so
  `api.ts` is back to main's text. No other file references the constants. Visible text is the same.
* Proof on my own isolated copy `rev3_soon` :4691 (PLATFORM_IDENTITY=local; never :4400): `check_signup_soon.ts` 17/17,
  exit 0. The built bundle (`web/dist/assets/signup-page-*.js`) carries the note's words.
* Journey score unchanged at 8.5 / 10: nothing in this diff changes what a user sees.

Reviewer: Approve 7b6974ce0630bf438dcc07956590bcb862c07daa
