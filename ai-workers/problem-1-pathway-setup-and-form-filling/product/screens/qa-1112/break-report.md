# Break report: QA1112-DEAD-LINK (PR #6880, commit 03509b8dc1)

Breaker, 13 Dec 2026. Scope: the client's public signing page `/sign/:token` (PL-13, front office), and only what the PR changes: the
why line and "What to do next" for not-found (unknown, tampered, malformed), EXPIRED, USED and SIGNED, and the frame's reply footer
hidden for those three. Other ended states (UPDATED, WITHDRAWN, DECLINED, REPLACED, declined-now) are unchanged and not checked for
their words.

Copy used: isolated `brk_qa1112` on :4591 (`PLATFORM_IDENTITY=local`, TTL 40), stopped afterwards (database removed). Links were
written by SQL as the builder's check writes them. Invoices were issued through `InvoiceMoney.issue`, because the
`money_invoice_write` trigger refuses issuing by SQL. Pages were probed with Playwright and axe-core (WCAG 2.2 AA), with scripts
in the session scratchpad.

Interference, said: another agent working in this same checkout staged main's three `public-sign` files and rebuilt `web/dist`
partway through my run (a mutation run, `tests/.rev_states.ts`). Two of my probes at 512 px hit that build and showed no next
step. I waited until the tree and bundle were back to the PR (`git status` clean; "What to do next" in `web/dist/assets/index-*.js`)
and ran them again. Every result below comes from the PR's build.

## Baseline
* `tests/check_qa1112_dead_link_browser.ts 4591 xr_studio_brk_qa1112`: 34/34, exit 0.

## Findings

### M1 (Major): an expired pay-step link tells the client to ask for a new link, which contradicts the door's sentence
* Did: signed the client's link (CLIENT_SIGNED), issued an invoice with CAD 120.00 due, and put the link past its expiry. Opened
  `/sign/<token>` at 1440 px and at 320 px (RTL firm name).
* Expected: the next step matches the situation. The agreement is signed and money is owed, so the way forward is to ask the firm
  how to pay, as the door's own sentence says. It is not a new signing link.
* Actual (page text, verbatim): "This link has expired. Ask Sample immigration firm how to pay. **What to do next** To ask for a
  new link, reply to Sample immigration firm's email." The page gives two different next steps, and the one under "What to do
  next" sends the client to ask for a new link to an agreement they have already signed. The footer is hidden, so nothing else
  corrects it.
* Why: `nextStep()` keys only on the state (`contract.ts:116-121`, `case "EXPIRED"`). The door uses the same `EXPIRED` state for
  both an unsigned link past expiry ("Ask <firm> to send the agreement again.", `api/src/front-office/signing/door.ts:108`) and a
  signed link with something still to pay ("Ask <firm> how to pay.", `door.ts:184`). `sign-page.tsx:93-94` cannot tell them apart.
* Also reached partway through the flow: on the Pay step, a Pay click answered `409 LINK_EXPIRED` goes through
  `endedBy(q, p.firm, p.brand)` (`sign-page.tsx:329`), ends in the same ended view and shows the same contradiction. This is
  reasoned from the code; the run used a firm with no card, whose Pay makes no call.
* The builder's check misses it: its expired link is never signed (`check_qa1112_dead_link_browser.ts`, `link("E", { expired: true })`).

### m1 (Minor): the not-found next step always says "your agreement"
* Did: read `NOT_WORK_NEXT` (`contract.ts:113`) against the door's document kinds (`door.ts:52`: retainer agreement, consultation
  agreement, **document**).
* Expected: words that fit every link this page serves.
* Actual: "Open the most recent email about your agreement…". A client sent a link to an `OTHER` document reads "agreement". It
  is still understandable, and the not-found page cannot know the kind (BR-7: it reveals nothing about the link).

## What held
* **Not-found names no firm, which is BR-7 (the not-found page reveals nothing about the link):** an unknown token carrying a real
  firm's ID (Sample firm and the solo firm), a tampered token, `not-a-token`, and a real token in upper case (`${E^^}`) all showed
  "This link does not work." with the why line and the next step. The header is empty, the tab title is "This link does not
  work.", there is no footer, and the firm name and client name appear nowhere in the page text.
* **Expired (unsigned), USED, SIGNED:** the door's sentence, then one "What to do next" naming the firm. The frame's footer is not
  shown (count 0), so the reply line is said once. The firm stays in the header. No personal data.
* **SIGNED reached partway through the flow** (the frame poll, `sign-page.tsx:278`): the message gets "You can close this page." and
  then the SIGNED next step. Nothing contradicts. The poll's TO_PAY still goes to the Pay view, not to an ended view (unchanged).
* **Decline, then reload:** `declined-now` and `DECLINED` get `nextStep(...) = null` and keep the footer, as the PR says (the state
  is upper-cased first, so "declined-now" does not match).
* **Upper or lower case state values:** `nextStep` upper-cases (`contract.ts:117`); `data-sign-state` stays lower case as before.
* **RTL firm name** (an Arabic operating name) at 320 px on expired, used and pay-expired: the name is isolated in `<bdi>` in the
  heading and in the next step, and the English sentence keeps its order (screenshot checked). No sideways scroll; axe 0.
* **64 unbroken letters as the firm name** at 320, 512 (1024 px at 200 % zoom) and 640 (1280 px at 200 % zoom): no element past
  the viewport, `scrollWidth` equals `clientWidth`, axe 0. The `[overflow-wrap:anywhere]` on the next-step `<p>` does its job.
* **1024 px and 1440 px:** no sideways scroll, axe 0 serious or critical on not-found, expired, used, signed and pay-expired.
* **Keyboard and screen reader:** focus starts on the `<h1>` (tabindex −1), and reading order is heading, why line, "What to do
  next" `<h2>`, then the step. Nothing in `main` can be focused (Tab only reaches the body), as BR-6 wants: nothing to press.
* **No page errors** on any probe.

## Not a finding (outside this PR's change)
* The consultation-agreement email builds `…/sign/consultation-agreement#<token>`
  (`api/src/front-office/booking/consultation-agreement/service.ts:254`). If that URL reaches this route, the token is the literal
  word, which is a not-found. I did not verify this; it is noted only so that someone looks at it.

Verdict: Changes (M1: an expired link on the Pay step gives a next step that contradicts the door's own sentence).

## Round 2: head fff845e059 (fix 46587be7d0)
Run on a scratch git worktree at fff845e059 (web built there; the builder's checkout not touched), isolated `brk_qa1112` :4591
(`PLATFORM_IDENTITY=local`), stopped afterwards. The builder's check passes 38/38.
* **M1 fixed.** A signed link past expiry with an issued invoice due reads "This link has expired. Ask Sample immigration firm
  how to pay. What to do next To ask, reply to Sample immigration firm's email." There is one ask and it agrees with the door;
  no footer. An unsigned expired link reads "…to send the agreement again. What to do next To ask, reply to …'s email."
* **The Pay-click path also holds.** I opened the expired, signed link with its GET answer rewritten in the browser to TO_PAY
  with card on, so Pay calls the door, then clicked Pay. The real server answered `409 LINK_EXPIRED` ("…how to pay."). The page
  turned into the same expired view with the same single next step, focus on the h1 and no footer.
* **m1 fixed in substance; one wording nit remains.** "the most recent email that sent you this link" no longer says
  "agreement". New Minor, m2: the sentence circles back. Read literally, the email that sent *this* link holds the same broken
  link, while the why line's case "a newer email may have replaced it" needs the client to open a *newer* email. "If that link
  does not work either, reply to that email" still gets the client to the firm, so it is no dead end. Minor
  (`contract.ts`, `NOT_WORK_NEXT`).
* **USED and SIGNED** now read "If something looks wrong, reply to <firm>'s email." under the door's sentence. They read well
  after "has been used…" and after "has been signed. You can close this page." (the frame poll). Said once, no footer.
* **Held again:** an RTL (Hebrew) firm name at 320 px on pay-expired, isolated by `<bdi>`; a 64-letter name at 320 px on used.
  Not-found at 512 px with a real firm's ID in the token names no firm (BR-7) and has an empty header. Focus starts on the h1;
  no sideways scroll; axe-core shows no serious or critical issue; no page errors.

Verdict: Approve (M1 and m1 fixed; m2 is a Minor wording nit that does not block).
