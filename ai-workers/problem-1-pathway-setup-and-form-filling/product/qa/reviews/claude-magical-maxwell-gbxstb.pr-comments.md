Question for the tech lead (1): party and clause 1. Recommendation: keep R1.3 at Partial until party is walled (CS-W3-r1, then the wall), and add a party read and delete line to j_3's W4 in that PR. The other choice is to name party an exception like audit_event and module_event. I don't recommend it: firm B can delete firm A's party row today.
Question for the tech lead (2): the brief said close QA-897. Closed: runtime_case and every table it named are walled except party, which moves to its own row, QA-933. Recommendation: accept the split.

Reviewer nit (round 2, left for the Lead): the report says case_client_counter is "not scored here", though clause 1 covers it. It is a named exception on check_pf12_walls' allow file; QA-933 names it.
Reviewer: Approve 9da600857ce2d58967b727728afdc5782bfe1f99
