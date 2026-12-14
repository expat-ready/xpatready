# PL-12 (Bring your clients): lines for the Lead (P-911)

No Reviewer line yet, no label, no ready: the PR stays a draft. It waits on AG18-PEOPLE point (2), as the tech lead (Lead 2) answered on 14 Dec.

## Hand-over (14 Dec, screens lane, cloud)
* Branch `claude/screens-pl12-bring-clients`, from origin/main f383b08e1. Built: the Pricing offer line (`pricing-claims.ts` OFFER, `pricing-page.tsx`), the "Import your clients" item (`firm-ready.ts`, `firm-ready.tsx`), `tests/check_pl12_bring_clients.ts`, and the IR-4 and PL-3 checks updated (IR-4 25/25, PL-3 claims 9/9 on an isolated copy).
* The check is updated to the answers: BC4 expects SKIP with "No program or service: not imported as a case". BC5 expects the case undo to keep the 10 cases (Kept, "is a case") and the people undo to remove the 40 people no case uses and keep the 10 a case uses. Its last run was 18/23, before those updates; every fail is the case half (imported people are not case clients).
* Next step, after AG18-PEOPLE (2) merges: `git merge origin/main`. If AG18-PEOPLE's client field is needed, the people CSV may need its client column mapped. Then isolated copy start → `tsx studio/tests/check_pl12_bring_clients.ts <port> <db>` → run-suites --changed → reviewer and breaker on the head → `Reviewer: Approve <sha>` here → the Lead readies and labels it.
* Unverified until then: BC5 people. Does the person target's undo keep a person a case uses? It must report "Kept" with its reason. If it removes them, that is a question for the tech lead, not a change here.
