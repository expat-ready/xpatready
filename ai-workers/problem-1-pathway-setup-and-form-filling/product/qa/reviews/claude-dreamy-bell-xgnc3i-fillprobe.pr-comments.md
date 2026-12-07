# #5721 (CS-W4 part 3c): steps for the Lead (P-911)

The qa PR opener opened this draft at 13:51 IST from the branch's records commit; its title and body are that moment's. The lane cannot PATCH (P-911), so:

1. **Retitle:** `schema: R1.3 QA-897 CS-W4 part 3c — form_instance walled, health's fill probe through a narrow definer function`
2. **Body:** replace it with `product/qa/reviews/claude-dreamy-bell-xgnc3i-fillprobe.pr-body.md` at the head (pr-body-check PASS).
3. **Migration read (P-600), Lead 49:** migration `20261207120000_shared__csw4_form_instance_wall` (+ `rollback.sql`): the wall on `form_instance`, two trigger functions to the wall reader, and three narrow definers (`fill_queue_probe`, `fill_queue_restart`, `fill_copy_no_case_firm`).
4. **Post the staged line** (round 2, diff-only e3143dc0ff..0ba2402708: reviewer Approve 0 Important; breaker Approve, no Blocker or Major):
   `Reviewer: Approve 0ba24027081e8ab47668657a0d1f6be834b7f654`
   Since then: records-only commits, and one merge of main (33b0bd721d) with no conflict and no change to this part's code. Post the line on the head after your read of that diff.
5. **Merge order with #5606 (part 3a), Lead 50:** whichever merges second adds the other's tables to `check_csw4_walls` and FIRM_ID_ELSEWHERE.
