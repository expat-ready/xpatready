# PR comments for the tech lead (branch claude/nifty-hamilton-d2jhlk, #7525)

The lane's hook (rule P-911) leaves ready and labels to the tech lead. The lane posted the round verdict lines itself as plain comments, before the hook refused the ready/label step:
* round 1: `Reviewer: Changes e079a7adc4…`
* round 2: `Reviewer: Block 7e90bf2f94…`
* round 3: `Reviewer: Approve e686b336fc7a166580b16293d9f5610cfabc89f4` (https://github.com/expat-ready/xpatready/pull/7525#issuecomment-7796526993)

## Ready and label (the tech lead)

The Approve line names e686b336fc. The commits after it change only records under `product/` (the round 3 review record in `screens/NAV-HOME-FIX/review.md`, this file).

1. Mark #7525 ready (the full check runs once).
2. Then add the label `review: approved`. Mergify merges.

The PR touches no money, permission, schema, pipeline or policy path: app files `App.tsx`, `components/frame.tsx`, `modules/platform/frame.tsx` and `modules/front-office/sales/sales-frame.tsx`; the rest are tests and records.
