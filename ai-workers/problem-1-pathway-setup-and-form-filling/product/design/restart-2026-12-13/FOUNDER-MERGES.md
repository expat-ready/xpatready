# Founder merges and clicks owed, 13 Dec 2026 (Lead 1, 08:58 IST)

One list (audit B5). Each needs the founder's hand because Claude Approvals or the guard blocks pipeline, policy or agent-settings files. Recommendation for each: merge when green.

1. https://github.com/expat-ready/xpatready/pull/6678 (pipeline SELECT-FOLDER-EXACT): merge. Unblocks https://github.com/expat-ready/xpatready/pull/6564 (then `fast` re-run there).
2. https://github.com/expat-ready/xpatready/pull/6671 (ci actions group, 7 updates): merge (gate files).
3. https://github.com/expat-ready/xpatready/pull/6527 (R1.1 DD-3 production image) with its deploy.yml change (29cae0676c): merge both once wave 2 makes it green.
4. https://github.com/expat-ready/xpatready/pull/6677 (STAGING-DISPATCH-ALLOW): first the founder's own settings.json change (security setting, his alone), then merge. Unblocks k6 + SEC-3 (https://github.com/expat-ready/xpatready/pull/6529).
5. https://github.com/expat-ready/xpatready/pull/6690, https://github.com/expat-ready/xpatready/pull/6691, https://github.com/expat-ready/xpatready/pull/6693 (Enforcer shallow clone, disk alarm, queue-only merge; .claude/ files): merge once `fast` is green after a re-run.

Clicks (the desk does them in the browser, P-752):
* Ready for review: https://github.com/expat-ready/xpatready/pull/6721 (qa records, AG11-DEACT PASS, AG1-LICENCE PASS), https://github.com/expat-ready/xpatready/pull/6591 (qa records, PL-16c PASS); and https://github.com/expat-ready/xpatready/pull/6661, https://github.com/expat-ready/xpatready/pull/6665, https://github.com/expat-ready/xpatready/pull/6683 after Lead 1 posts their gate lines.
* "Re-run failed jobs" (the classifier refused Lead 1): runs 49049460680 (https://github.com/expat-ready/xpatready/pull/6716), 49051206395 (https://github.com/expat-ready/xpatready/pull/6693), 49051163319 (https://github.com/expat-ready/xpatready/pull/6691), 49051144327 (https://github.com/expat-ready/xpatready/pull/6690), 49051118454 (https://github.com/expat-ready/xpatready/pull/6642), 49053472511 (https://github.com/expat-ready/xpatready/pull/6632), 48942549139 and 48942549148 (https://github.com/expat-ready/xpatready/pull/6578), at https://github.com/expat-ready/xpatready/actions/runs/<id>.
