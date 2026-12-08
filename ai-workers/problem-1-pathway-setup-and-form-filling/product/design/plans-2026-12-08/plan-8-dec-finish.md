# 8 Dec plan: finish Release 1, finish the second track, look like a real product (desk 4, 03:4x IST, on the founder's "yes, plan it")

The founder's words: "complete the entire product today … finish track B also … not a toy, a $1 million product."
Track B here = **the second track, IR-1 to IR-15 (P-936, the investor-ready rows)**. If he meant Lead B's older Track B rows, say so and this plan widens.

## 1. Founder steps: what the desk did, and the few that stay his
| Step | Who | Why |
|---|---|---|
| Restart the local demo (:4400) | **desk, done in his terminal tab** | He agreed. It was blocked by an empty stray `.claude` folder inside `prisma/migrations` (untracked, since 24 Nov), which the desk removed. |
| #5692 Approve post (mailbox Move and Un-file) | **Lead 56 + lane, no founder** | Root fix: the lane runs a fresh diff-only review on the exact current head, so the Lead posts what was actually approved. The refusal only happened because the head differed. |
| #5716 git push in lane …kf2twz | **founder** (one click in the lane) | A permission prompt in a Claude app: the desk may never press Allow for him. |
| R1.1 hosting sign-up | **founder** | Account creation, password, authenticator, AWS secret: his only. |
| Merge the lead-sync fix PR | **founder** (one click) | It changes a Claude Code safety hook (the prompt gate). The desk reviews it, checks it is green and hands him the link with a verdict. |

## 2. Covering the bad parts (each gets an enforcer, not just a note)
| Bad | Root cause | Fix | Enforcer | Owner |
|---|---|---|---|---|
| Half of merge batches failed (9/18) | PRs entered the queue without a full suite run on head + main; two migrations shared a stamp (#5606/#5791) | Queue entry needs (a) a full pr-suites run on the current head merged with main and (b) a unique migration stamp; risky PRs (migration, auth, money) batch alone | Mergify queue condition + a migration-stamp check in pr-rules | pipeline lane; **the founder merges** |
| Lanes idle 45–204 min waiting on the Lead | The Lead was past its bar with no standby; reads waited | Lead answers every blocked lane within 30 min at each :17/:47 check; when a read is long (security), it delegates the diff read to a fresh reviewer agent and posts on that | lead-watch prints "blocked lanes > 30 min" as RED | Lead 56 |
| Safety-check refusals moved work to the founder at night | The Lead posted Approve on heads the reviewer did not see; a lane's push needed approval | A lane always re-reviews its final head before staging; the Lead posts only an exact-sha match. A lane that will need a push approval asks before the founder sleeps | the gate already checks the full sha; add "pending approvals" to the desk's 21:00 IST check | Lead + desk |
| lead-sync froze the founder's prompt (02:24) | Two overlapping syncs, no lock, errors hidden | Lane "Harden lead-sync" (running): lock, self-repair, never block a prompt | its own check cases | lane, **the founder merges** |
| No standby Lead 21:22–03:3x | Standbys start only on the founder's typed turn | At every founder message the desk starts a missing standby Lead and desk first, before anything else | desk check: "standby Lead exists" RED if none | desk |
| The Flow Check page went 2 h without a refresh | It was only on the hourly list | Desk 6 takes over the hourly refresh at desk 5's hand-over | desk check | desk |
| Demo :4400 could not be restarted by sessions | The sandbox cannot stop the server; a stray folder broke Prisma | The desk restarts it in the founder's terminal tab on his standing OK (8 Dec) | — | desk |

## 3. Finish today: the 4 Release 1 rows (106 → 110)
| Row | Left | Next move | Lane |
|---|---|---|---|
| R1.3 Walls between firms | CS-W4 part 3b, then a qa re-walk | start a build lane for 3b now | new lane |
| R1.5 Sign-in, passkeys | #5842 read → PR 2 (Profile list with Remove) → staging proof on the real pool | Lead 56 reads #5842 first; PR 2 lane starts as soon as PR 1 is queued | existing + new |
| R1.52 Mailbox, WhatsApp | #5715 (Lead choice), #5716 (founder push), #5692 (fresh review), #5775 (Lead post), then L-11u panel, then a qa walk | Lead 56 clears all four this morning | existing lanes |
| R1.1 Hosting in Canada | #5684 sender fix (draft) → founder sign-up | lane finishes #5684 by 10:00 IST so the founder signs up in the morning | existing |

## 4. Finish today: the second track (IR rows)
| State | Rows |
|---|---|
| Merged | IR-2a ribbon, IR-2c front-office seed, IR-2d finished story, IR-4 firm-ready checklist, IR-5 per-person status, IR-6 case Overview, IR-9 part 1 plain words, IR-11 docs, IR-13 terms/privacy/footer |
| In flight | IR-3 header #5772, IR-7 client branding #5736, IR-8 Trust page #5631, IR-9 part 2 (push now), IR-14 coverage page #5635, IR-15 confirm dialog #5775 |
| Not started | **IR-1 demo-recording mode, IR-2b realistic names, IR-10 one status per form + 26-item checklist** |
| On hold | IR-12 front door (P-936 hold; the founder can lift it) |
Start IR-1, IR-2b and IR-10 lanes now (WIP cap 26 allows it). Ask the founder whether IR-12 comes off hold today.

## 5. "Not a toy": what makes it look like a $1M product
Already rows: seed realism (IR-2a–d), header and logo (IR-3), client branding (IR-7), trust page (IR-8), plain words (IR-9), confirm dialogs (IR-15), terms/privacy (IR-13), demo mode (IR-1).
Also matters, mostly not yet rows:
1. **A real brand kit**: logo, favicon, colours, type, one set of design tokens used everywhere. A logo needs the founder's choice.
2. **A seed story that holds together**: 3 firms, 40–60 clients across every stage, dates relative to today, real-looking documents and fees, Canadian addresses, no "Sample" or test words in view, money that adds up.
3. **Every screen in a finished state**: empty states, loading skeletons, error and not-found pages, no raw ids, no English/French mix-ups, consistent tables (sort, filter, paging).
4. **Speed**: every demo-path page under 1 s; no spinner longer than 300 ms.
5. **A real domain, HTTPS and branded email** (R1.1's SES sender, DKIM), so emails do not land in spam.
6. **Trust**: Canadian data residency stated, audit trail visible, security page, status page.
7. **Accessibility** (WCAG 2.2 AA: keyboard, contrast) and a phone-sized client portal.
8. **A demo script and recording mode** (IR-1) plus a 3-minute walkthrough video.
9. **First-run onboarding** (IR-4 done) and in-app help.
→ A research lane benchmarks these against leading immigration and legal practice-management products and turns the gaps into shaped rows (section 6).

## 6. Started or sent now
- Lead 56: this plan, to rule on and start the lanes in sections 3–4 (the desk starts the claude.ai lanes the Lead names).
- Research lane "Production-look research": a read-only report with shaped rows.
- Desk 5 and desk 6: section 2's desk enforcers.

## Honest forecast
- 107 by mid-day (R1.3).
- R1.52 and R1.5 today only if Lead 56 clears the four waits by 08:00 IST and batches stop failing.
- R1.1 needs the founder's sign-up before noon.
- Second track: about 15 of 19 rows by tonight; IR-12 depends on his hold.
- Production-look rows from the research land on 9–10 Dec.
