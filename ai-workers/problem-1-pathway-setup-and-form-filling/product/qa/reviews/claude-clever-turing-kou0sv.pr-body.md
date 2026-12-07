Title: standards: FO-11 part (a) — technology gate: WhatsApp by Meta's Cloud API direct, no provider, no new library

## Explainer
What changed: one gate note, `product/design/tech-gate-whatsapp-2026-12-07.md`, the STANDARDS §1 entry FO-11 (a) asks for. It compares Meta's WhatsApp Cloud API called directly with a provider (Twilio, 360dialog and the like), an official SDK, the phone app and the on-premises API, on licence, data location, cost to the firm and template and webhook handling, and recommends the Cloud API direct with no new package (Node's own `fetch` and `node:crypto`; the firm's token sealed by `SecretBoxPort`).
Why: P-574 (4) (WhatsApp beside email; each firm its own WhatsApp Business account; the service through STANDARDS §1 by the row). PRs 2 (connect + templates) and 3 (send + routing) build on this choice.
What could break: nothing runs differently; records only. The risk is in the facts: Meta's and the providers' pages are refused by the cloud network, so every Meta fact is from search snippets, marked (S) "Not verified at source; to confirm on the Mac", never from memory.

## What and why
FO-11 part (a) of runtime L-11a (Lead 47 via Founder desk 3). Only the new gate note and this body file. No code, no package, no migration.

## Plan
1. Read the row's task spec (`task-spec.py FO-11`), AG-16-18 and P-574.
2. Read the message layer's present state (`ports/consent.ts` Channel, `send/channels.ts`, `consent-store.ts`, `ports/secret-box.ts`) for the problem and the integration lines.
3. Try Meta's pages; record what could and could not be read.
4. Write the note in the shape of the earlier gate notes (problem, options, integration, data, cost, when to reconsider).

## Done when (this part); stop after 2 tries on any one failing check
Done when: the gate note exists with problem, options (direct vs provider at least), licence, data location (Meta processes in the US; the privacy-notice line), cost to the firm, template and webhook handling, and when to reconsider; every outside fact carries its source and its verification state; `pr-body-check.py` and `check-docs.sh` pass.
* Records only: the test is the read of the note against those headings; no suite applies.

Mutation: none (records only; no code to mutate).

## Checks
* `pr-body-check.py`: see the last push.
* `run-suites.sh --changed`: records only, no suite selected.

## Review findings, each answered once
* Round 1 on f91e6fe33 (fresh screen-reviewer, Changes): Important 1 (our own Meta business verification and app review missing from integration cost) fixed: a line under option 1, the provider comparison and question 2. Important 2 (uncited provider claim on in-window billing) fixed: both provider pages named (S), the conflict with Meta's page stated, billing inside the window "not known; to confirm on the Mac". Nits 1-3 fixed (webhook_receipt is Stripe's only; one deadline, before PR 2's label; providers "for example", "data processor" marked Unconfirmed: no counsel).

## Questions
1. Canada local storage per phone number at registration (recommend yes when Meta offers it for the number; the US privacy-notice line stays). Changes PR 2's registration call only.
2. Our own Meta tech-provider verification and app review (an outside clock on us; a row in design/outside-dependencies.md, P-618), the (S) facts, Meta's terms, the template endpoint, the webhook page and the Graph version are confirmed by Lead B on the Mac before PR 2's label (recommend before, since PR 2's recorded fixtures are shaped on them). Or allow `developers.facebook.com` on this environment's network so the lane reads them itself.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (only the FO-11 row; FO-12b/FO-7p name WhatsApp as a channel only), open PRs (none on WhatsApp or FO-11, 7 Dec), main's code at 7f07ae66 (`whatsapp`: the Channel enum, the channels.ts comment, consent-store wording, automation and template mentions; no adapter), design/tech-gate-*.md (none on WhatsApp) and qa/BUGS.md (none); none.
Docs read: none (no new library API). Meta pages tried, refused by the network (developers.facebook.com, graph.facebook.com, www.whatsapp.com, www.twilio.com), 7 Dec 2026; search snippets only, each named in the note.
Cost: US$0 (no model call; live AI off). Context share: about 25% of this session.
On the demo: nothing to see (records only).
Card unchanged: records only, no module touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxjm67bjkPvs1fMHL2
