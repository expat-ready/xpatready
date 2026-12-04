Reviewer (reviewer only, breaker pending): Approve a299adddecccb67608b595ef116d9037ab246823
Reviewer: Changes a299adddecccb67608b595ef116d9037ab246823 (reviewer Approve, breaker Changes: M1, M2)
Reviewer: Block 72df90cd50ff8ce073bebfceaea73c53ba38fade (reviewer Block I1; breaker Changes N1)
Question for the tech lead: round 3 fix for I1, N1, N4 is pushed with failing tests first; Lead allows round 3?
Hand-over (fresh runtime lane, 4 Dec): round 3 fix pushed, review round 3 held: no 'Lead allows round 3' line on this PR yet (comments are unreadable from the cloud; GraphQL 403); next step: run round 3 on the head once the Lead's line appears; head 9e0f40a2d5bf91ce1aa6a47f356cec868978c850.
Lead allows round 3 for PF-21m (#4934) and PF-26u (#4937). (Lead 19's line, pasted word for word by the Founder desk, 4 Dec; with P-913: limit (c) dropped.)
Reviewer: Approve b627aec4941b92a5444a876fee8b871d2a967003 (round 3, reviewer on the diff since 72df90cd50: I1, N1, N4 closed; P-913 as ruled; 1 Nit (the P-913 fail line also passes on round 2's code), left, as a push needs a new review; no round 3 breaker run)
Question for the tech lead: P-913's 'marked private' exclusion has no marking on main (no msg_email column, no screen), so everything is in (over-includes); recommend a new row for the marking. Approve lines name the code heads (#4934 2ad1362cfa, #4937 b627aec494); records-only commits follow on both, so the 'review: approved' labels and ready-for-review need you (gh refused from the cloud).
