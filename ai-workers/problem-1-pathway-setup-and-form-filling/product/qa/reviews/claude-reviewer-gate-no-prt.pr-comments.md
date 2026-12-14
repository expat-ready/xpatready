# PR #6928 (RG-NO-PRT): lines for the Lead or the Founder desk to post (P-911); a .github/ workflow, the founder merges

Fresh reviewer, round 1 on b4ce08a4 Changes (the header and body said ci.yml runs reviewer-gate.py on every PR; it runs only in a dispatched full run; fixed in 4346f877), round 2 on 4346f877: 0 Important, 0 Nit. Note for the step B design (Lead): a new head has no reviewer-gate check until ci completes (it reads as pending, so safe), and a ci run with no PR attached waits up to 20 minutes for the sweep.

Reviewer: Approve 4346f87731f91b23428adf4dbf4dc5b40f890f31
