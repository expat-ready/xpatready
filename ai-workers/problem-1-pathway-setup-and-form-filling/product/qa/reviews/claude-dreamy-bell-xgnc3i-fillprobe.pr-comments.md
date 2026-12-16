# #5721 (CS-W4 part 3c): steps for the Lead (P-911)

The qa PR opener opened this draft at 13:51 IST from the branch's records commit; its title and body are that moment's. The lane cannot PATCH (P-911), so:

1. **Retitle:** `schema: R1.3 QA-897 CS-W4 part 3c — form_instance walled, health's fill probe through a narrow definer function`
2. **Body:** replace it with `product/qa/reviews/claude-dreamy-bell-xgnc3i-fillprobe.pr-body.md` at the head (pr-body-check PASS).
3. **Migration read (P-600), Lead 49:** migration `20261207120000_shared__csw4_form_instance_wall` (+ `rollback.sql`): the wall on `form_instance`, two trigger functions to the wall reader, and three narrow definers (`fill_queue_probe`, `fill_queue_restart`, `fill_copy_no_case_firm`).
4. **Post the staged line** (Lead 53 via Founder desk 4: fresh Opus reviewer, its own context, diff-only 0ba2402708..70412bf50f, 0 Important, 0 Nit. Part 3c's 10 files add and remove the approved lines; the rest is records and the clean merge of main):
Reviewer: Approve 70412bf50ff166c295dd040159e2b3c2b66a7751
   The commit that stages this line changes only this file.
5. **Merge order with #5606 (part 3a), Lead 50:** whichever merges second adds the other's tables to `check_csw4_walls` and FIRM_ID_ELSEWHERE.
6. **Migration stamps:** this part is 20261207120000. #5606 (part 3a, 20261207110000) and #5791 (FO-11) share 20261207110000; a re-date of either goes after 20261207120000 if this part is on main or still open.
