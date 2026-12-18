# Ready briefs (P-1093 finish-first; P-1090 enforced by a tool)

`ready/` (with its own README.md, which is not counted) holds the lane briefs the Lead has written ahead: one `.md` file per brief, the brief's whole text, ready to
paste as a session's first message. A brief counts as ready when `tools/brief-check.sh --brief` accepts it, judged at
its commit time. When a lane starts from a brief, the Lead moves the file out of `ready/` in the next records PR.

The Enforcer's check C-briefs-ready (`tools/finish-checks.py briefs-ready`) wants **10 or more** ready briefs at 09:00
and 21:00 IST and for 30 minutes after a Lead hand-over (the time on `CURRENT-LEAD.md`'s `current_lead:` line).
