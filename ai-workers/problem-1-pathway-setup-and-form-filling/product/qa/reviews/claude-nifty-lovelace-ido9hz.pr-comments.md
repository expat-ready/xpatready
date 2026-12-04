Comments to post on PF-114 part 2's draft PR, in order, once the Desk opens it (body: claude-nifty-lovelace-ido9hz.pr-body.md; GraphQL is refused in this lane, so `gh pr create`, `gh pr comment` and `gh pr ready` cannot run here):

1. Concept: approved by Lead 17 on #4933 (questions 0-3 yes). Challenge `screens/PF-114/challenge.md`: Build after these changes, all accepted; build discoveries recorded there (four, for the Lead to accept).

2. Reviewer: Changes 117583ecaaf0e6c16ff59af37e98bb524e43f3c3
   (round 1: reviewer 3 Important, 3 Nit; breaker 1 Major, 5 Minor, 4 Nit. Answers: breaker M1, m1-m5, N1-N3 fixed in a049628; reviewer I1 (End now gone from the next page), I2 (the end read counted; a banner that runs out leaves the open page), I3 (your own time beside UTC), N1, N2 fixed in 72f0351 and da5f5b3 with a test step each; reviewer N3 and breaker N4 recorded as build discoveries.)

3. Reviewer: Approve da5f5b3ad6da6d5cf9fdadcb311c17342075d8ca
   (round 2: reviewer 0 Important, 2 Nit, journey 9.5/10; breaker round 2: no Blocker or Major, 3 Minor, 4 Nit. Commits after da5f5b3 add only records: review, break report, PR body, these comments.)

4. Label gate (P-312, P-317): the row's pack on a fresh isolated copy built from the branch, started and stopped in one command: `isolated.sh runtime_banner 4476 start … && trap '… stop' EXIT && check_pf114_banner_browser.ts` → 24/24, `check_pf114_banner_web.ts` → 13/13, `check_pf114_banner.ts` → 32 passed, 0 failed; exit 0. Walk at 1440: console page, publish dialog, firm Home and Leads (screenshots on the lane's copy). No open Major. Then: `gh pr ready` and the label `review: approved` (for the Desk; this lane cannot).

5. Follow-ups for the Lead (Minor and Nit, not blocking; one small runtime row recommended, after #4929 and this PR merge):
   - breaker r2 Minor 1 / reviewer r2 Nit 2: the words kept by "Show it" are lost after editing the banner in the way, and come back after Cancel or "Discard" (clear them on close; keep them over an edit).
   - breaker r2 Minor 2: with every field empty, the page's own time check names only the end first; the messages are named on the next press (send to the server when only the times pass, or check the messages too).
   - breaker r2 Minor 3: a scheduled banner that starts while its Cancel dialog is open keeps "Cancel" words and says "Banner cancelled." (take the words from the re-read banner).
   - reviewer r2 Nit 1: an ended bar can flash for about 50 ms on the next page while the new read is in flight (draw only after this page's read).
   - breaker r2 Nits: "… UTC (… UTC)" for a reader in UTC and the zone shown by its system name; History at 375 px breaks words; a slow dismissal shows the bar again for about 2.5 s on another frame; the History header still says "Window (UTC)".

6. Hand-over (4 Dec, runtime lane): PF-114 part 2 approved at da5f5b3 on branch claude/nifty-lovelace-ido9hz, stacked on #4929. Next in the chain: PF-116 p1+p2 (one PR, stacked on this one), then PF-115 p2.
