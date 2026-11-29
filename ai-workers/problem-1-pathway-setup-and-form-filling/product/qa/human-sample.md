# Human sample: the founder walks 2 newly Proven capabilities a week (P-782 (1))

Written by `tools/human-sample.py` (lead-watch.sh). The Lead records the founder's answer for each row under its ask with `python3 -I product/tools/human-sample.py answer R1.n yes|no "note"` and commits. A "no" reopens the row as Partial with a qa bug; an ask unanswered for 7 days is a red "Needs you" line.

## Ask 2026-11-29 07:18 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.10 10 Checking every input | http://localhost:4400/account | Every PF/FO route checks body, query and params against one schema; wrong type, missing, unknown and over-long fields each answer 400 Problem Details naming the field in plain words; qa probes every route in the route table | yes / no |
| R1.48 48 Sending, delivery state, bounces, the firm's sender name | http://localhost:4400/book/sample-firm | Each message shows Sent, Delivered, Bounced or Failed from the provider's test events; a hard bounce stops sends to that address; the from-name is the firm's | yes / no |
