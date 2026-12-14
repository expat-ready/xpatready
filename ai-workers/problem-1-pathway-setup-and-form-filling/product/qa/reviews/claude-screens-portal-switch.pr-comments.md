Reviewer: Changes 68e92ddaa27ba89392af694de8b05259715abb7c

Reviewer: Approve a5a0406776e0c3226adf8e231c985bd59aa051af

(Round 1 screen-reviewer on 68e92ddaa2: 1 Important, 3 Nit, 1 Pre-existing, all answered in ce978af199 and a5a0406776. Round 2 diff since 68e92ddaa2: Approve, 0 Important. Breaker (permissions) on a5a0406776: 0 Blocker, 0 Major, 4 Minor. Commits after a5a0406776 hold records only: review.md, break-report.md, the PR body and this file.)

Reviewer: Approve c648376c967d2ce302426eb3a1c89f94bb88a073

(Diff-only reviewer on a5a0406776..c648376c96, asked by the tech lead on #7146: records only, Approve, 0 Important, 1 Nit (optional: break-report.md names three scratchpad screenshots; left). Its round-3 notes, kept here because the gate accepts only qa/reviews/<branch>.* after the approved head:)


# Round 3 (records diff a5a0406776..c648376c96, asked by the tech lead)

Reviewer (fresh context, did not build it; Lead 2 asked for this round on PR #7146) · diff `a5a0406776..c648376c96` only · 14 Dec 2026. No app copy started (no code changed).

**0 Important, 1 Nit, 0 Pre-existing**

* **Records only:** the diff touches four files, all `.md`: this review (round 2 appended), `break-report.md`, `qa/reviews/claude-screens-portal-switch.pr-body.md` and `.pr-comments.md`. No app, test or tool file changed.
* **PR body against the records:** round 2 "Approve, 0 Important, 1 Nit" matches round 2 above, and Nit 6 (25/25) is fixed (`pr-body.md:34` now says 27/27, the same as my round-2 run). The breaker's line "0 Blocker, 0 Major, 4 Minor", the API results (Case Officer 403 on all four routes, Case Manager case switch only, another firm 404, malformed ids 404, wrong bodies 422/400, concurrency clean) and Question 2's m1-m4 all match `break-report.md`. "20 concurrent changes" leaves out the 10 extra PUTs on the default; it is not wrong. The new runs on cp1swf :4447 (case home 26/26, plain 20/20, adopt13 45/45, pf121 35/35) are the builder's claims. No record in this diff backs them, and I did not rerun them.
* **Against the approved code:** every line the break report cites matches `a5a0406776`: `portal-switch.tsx:44` query key, `:49` `if (!may) return null`, `:66-76` (the `isError` branch replaces the words, `:76` still draws the control, and `aria-describedby` points to `:72`), `:110/:111` two alerts, `:113` control drawn from `q.data`, `lib/api.ts:68` `refetchOnWindowFocus: false`. Nothing contradicts the code.
* **No personal names:** staff are user-R/O/T/S and the client is Client A.
* `pr-comments.md` verdict lines match rounds 1 and 2.

## Finding
7. **Nit: a record points to files that are not committed (P-557, always committed).** `break-report.md:23,28,33` cite screenshots in the breaker's "scratchpad" (`s2-keylost.png`, `adv-policy-lost.png`, `s3-401.png`). Nobody else can open them. Only the first has a description. **Fix:** describe the other two in a few words, as `:23` does, and drop the scratchpad paths (or commit the images under `screens/CP1-PORTAL-SWITCH-UI/`). Optional.

The journey score is unchanged: **8.5/10, pass** (round 1).

**Verdict: Approve** (no open Important; Nit 7 is optional).

Verdict line: Approve c648376c967d2ce302426eb3a1c89f94bb88a073
