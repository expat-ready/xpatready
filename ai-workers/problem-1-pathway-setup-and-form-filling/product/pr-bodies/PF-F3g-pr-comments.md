<!-- PF-F3g: lines for the Founder desk to post on the PR (branch claude/peaceful-brown-bszodg), in this order, each as its own PR comment. The cloud lane's PR create call was refused (4 Dec), so it could not post them. -->

1. After opening the PR as a draft from pr-bodies/PF-F3g.md (title on its first line):

Reviewer: Changes 135a4fd7d23b8261381a2ddfd1f8be912a0e821b

2. Then (round 2: reviewer Approve on 7cdba8c7c4002f936bacf6b76001b702ddd158c7, breaker Approve on 135a4fd7d23b8261381a2ddfd1f8be912a0e821b; every commit after 7cdba8c touches only product/pr-bodies/ and product/screens/PF-F3g/, records, no code). The head was cc19d8343d61edefe203565b66a631cceef7c8b5 before this file was committed; this file's commit is the PR's head. Check `git diff cc19d8343d61edefe203565b66a631cceef7c8b5..<PR head> --stat` shows only this file, then post, with the PR's full head SHA:

Reviewer: Approve <the PR's full head SHA>

3. Then mark it ready (the full check runs once, deploy-synth.yml included) and add the label `review: approved`.

Deploy (founder only, after his yes; nothing deployed by the lane): see "Deploy order" in PF-F3g.md. The hand-made GuardDuty plan on the staging documents bucket is deleted FIRST (one plan per bucket).
