This is a journey PR. It changes `prototype/studio/tests/journeys/j_61.ts` (+4/−2) and adds this body file. It touches no records.

Duplicate check: read origin/main at ~14:3x IST 1 Dec; no open pull request touches `tests/journeys/j_61.ts`.

Done when: on this PR's walk, j_61's W8 step ("an expired link is refused in words ('expired') …") passes.
- W1-W3 and the W6/W7 API steps still pass.
- W4-W7 by screens still fail on FO-6j, as expected: R1.61 is Partial (parts missing: FO-6j, FO-7c's payment record, the pay page), so the walk job stays red on those steps by design.
- pr-rules and ci are green.

**Why:**
- W8's stand-in token was `randomBytes(24)` base64url: 32 characters, with no firm id.
- Main's door accepts only `TOKEN_SHAPE` (`front-office/signing/door.ts:35`). It answers anything else with its one 404, "This link does not work.", before it reads the expiry.
- On a well-formed token, main already answers EXPIRED in words (`door.ts:77`).
- The stand-in now has the door's shape: the firm id's 32 hex digits, a dot, then 43 base64url characters. The signer row keeps the whole token's sha256, as `service.ts:91` writes it.
- This change was moved out of #4512 at the tech lead's ask, so #4512 stayed records and qa checks only.

**Review:** one fresh Opus reviewer round on f21b60854: Approve. It traced the token through `door.ts` (shape, firm, lookup, EXPIRED) and through the sign page. 8c65d8909 carries the identical change on main (re-checked: byte-identical, and j_61.ts is unchanged on main since). The head adds only this body file. The reviewer line follows as a comment.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda7v8KfTyiLS7vemBxn
