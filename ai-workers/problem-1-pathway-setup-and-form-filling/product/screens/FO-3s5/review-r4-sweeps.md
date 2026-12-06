# FO-3s5 review, round 4 (diff only): the two pr-suites sweep fixes

PR expat-ready/xpatready#5322, branch `claude/runtime-fo3s45`. The Lead allowed this round. I read only
`git diff 07532f35a5c583bb3a13cc90286294e3afd4e1c7 5c881a3a7863567b8b6e829f2376aab3824aa555`, which has two commits:
3abb6ec1cb (QA-53 marks and lists) and 5c881a3a78 (PF-28, input schemas: the calendar callback's and the stand-in's query
schemas).

**0 Important, 3 Nit, 1 Pre-existing**

## What I ran (at 5c881a3a78, fresh isolated copies, ports 4433-4435, never 4400)
* `check_pf28_inputs.ts` (copy started with `PLATFORM_IDENTITY=local AI_LIVE=off`, as its usage line says): **51/51**.
* `check_forms_qa53.ts` on a fresh copy started with no extra settings, as its usage line (`:10`) and run-suites.sh start
  it: **53/53**. (When the copy was started with `PLATFORM_IDENTITY=local`, three checks failed: PF-5 sign-up 422,
  PF-4t `session/local` 422, PF-4p portal 401. Those come from the copy's settings: none of them touches the calendar,
  and with the usage line's settings all 53 pass.)
* curl against the copy:
  * `callback?code=x&state=y&error_subcode=cancel` → 422 problem+json naming `error_subcode`, and no Set-Cookie;
  * `callback?code=x&state=y` → 303 to `/account/calendar?calendar=failed`;
  * Google's full error return (`error, state, scope, authuser, prompt, hd, iss`) → 303 to `calendar=not-connected`;
  * `callback?state=a&state=b` → 422 "state: This must be text.";
  * `fake-calendar/consent?state=abc&x=1` → 422, and with `state=abc` alone → 200;
  * `POST consent/allow?state=abc&evil=1` → 422.

## The questions asked
* **Is a sweep weakened? Is each list entry true?** No sweep is weakened.
  * QA-53: the rule in `check_forms_qa53.ts:43` is unchanged. Both marks now sit on their route's line, so the sweep sees
    them (and the found/declared count matches again).
  * The three REVIEWED entries are true: the callback is an open read keyed by the signed state plus the cookie. The two
    stand-in pages are registered only when `local` is set (`features/front-office-calendar.ts:56`).
  * The six PUBLIC_WRITES entries match the six `@Post` routes in `fake-calendar-page.ts:85,95,122,140,142,144`. They are
    sorted, and each answers `gone()` (404) off a fake copy or on a bad state.
  * PF-28: `REAL[":provider"] = "google"` also fills `/api/hooks/signing/:provider`. There it makes the check stricter,
    not looser: the path no longer holds a random id, so a 404 is no longer excused (`randomIds`). The `id:provider`
    not-a-uuid probe is still sent, and `pf28-allow-list.json` is untouched.
* **CallbackQuery's field set:**
  * RFC 6749 §4.1.2 and §4.1.2.1 give `code, state, error, error_description, error_uri`; all are present.
  * Google's documented extras (`scope, authuser, prompt, hd`) and RFC 9207's `iss` are present. So are Microsoft's
    `session_state` and `client_info`.
  * One possible gap is N1.
* **Does "never throws" still hold, and the cookie?** Nest's exception filter still answers under `@Res()` without
  passthrough: the curl above got 422 problem+json.
  * The cookie is left alone on a 422. That is the same as any refused return (review r2 N1), so the sign-in that set it
    can still finish.
  * The 422 body names fields only, never values, so no `code` is echoed back.
  * The service's "never throws" sentence is now false: see N2.
* **Order:**
  * `MyCalendar.callback` parses at `routes.ts:112`, before the port, the connections, `error`, the state mark and the
    exchange. The controller reads only the cookie before it.
  * The stand-in parses on the first line of `consent`, `allow` and `cancel`, before `this.fake()` and `STATE.test`.
  * The order holds.

## Findings
**N1 (Nit, question, unverified; bug class: over-strict allow-list of external input).**
`api/src/front-office/calendar/routes.ts:63`: CallbackQuery is strict, so any field a real provider adds that is not on
the list shows the person a raw problem+json 422 page after consent, not My account › Calendar.
* As I recall it, Microsoft's v2 endpoint can return `error_subcode=cancel` when the person presses Cancel, and Google
  has added fields over time. I cannot verify either here.
* RFC 6749 expects a client to ignore response parameters it does not know (§5.1, for the token response).
* Microsoft stays hidden until its adapter lands (P-916, the Microsoft calendar adapter's row), so nobody can reach this
  today.
* Fix: add `error_subcode` now. When the Microsoft adapter lands, re-check the field set against a recorded real return
  (both the allow and the cancel return).

**N2 (Nit; bug class: stale contract comment).** `api/src/front-office/calendar/routes.ts:109` says "never throws; the
answer is where the browser goes next". Since line 112 it throws a 422 on an unknown or repeated query field.
* Fix: say so in the comment ("throws 422 on a query that breaks CallbackQuery (PF-28); otherwise never throws").
* If the Lead would rather a malformed return land on `calendar=failed`, that needs a PF-28 exception for this route.
  That is the Lead's call, not this PR's (see Questions).

**N3 (Nit; bug class: wrong words in a list reason).** `tests/check_forms_qa53.ts:78`: the reason says the callback
"answers only a 302". It answers a 303 (`res.redirect(303, …)`, confirmed by curl), and since 5c881a3a78 it can also
answer a 422.
* Fix: "answers a 303 to My account › Calendar, or 422 on a malformed query".

**P1 (Pre-existing; bug class: fragile line-scan heuristic).** `tests/check_forms_qa53.ts:43` treats any line matching
`^@OpenRead\(.*\)$` as a controller-level mark. Written on its own line, a one-line `@OpenRead(...) @Get(...)` looks the
same, and so its route is never seen.
* The found/declared count caught it this time, so it was not silent.
* Fix in a later row: also require that the next decorator is `@Controller(`, or that the line contains no
  `@Get|@Post|…`.

**Root cause or symptom (fix PR):**
* PF-28 (5c881a3a78): the root cause is fixed. The query is now parsed at the edge before anything is read.
* QA-53 (3abb6ec1cb): the code side is correct and matches the booking door's form. The sweep heuristic that hid the
  routes stays as it was (P1).

## Questions (left-out work, P-582)
* PF-28 strictness against the provider callback's "never throws" contract (N2): should a malformed provider return
  land on `calendar=failed` under a named exception, or is a 422 page acceptable? Lead to decide. Today the allow-list
  only shrinks, so the builder could not choose the exception.
* The Microsoft adapter row should carry "re-check CallbackQuery against a real Microsoft return" (N1).

Journey test: not rerun this round. The prompt limits this round to the diff, and the diff changes no screen or journey
step, only query parsing on two redirect doors. The reviewer journey score for FO-3s5 stays the one in
`journey-test-reviewer-2026-12-06.md`. The builder reports j_43 16/16 twice.

Reviewer: Approve 5c881a3a7863567b8b6e829f2376aab3824aa555
