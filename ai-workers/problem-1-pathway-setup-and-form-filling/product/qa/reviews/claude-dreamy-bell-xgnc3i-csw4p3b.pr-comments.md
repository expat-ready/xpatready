# CS-W4 part 3b (QA-897): steps for the Lead (P-911: a lane cannot PATCH, label, mark ready or merge)

1. **The PR** is opened as a draft by the PR opener from `claude-dreamy-bell-xgnc3i-csw4p3b.pr-body.md` (its Title line).
2. **The reviewer's line.** Lead 56 asked for the records to be pushed first and the review last, so that the Approve line names the PR's real head. The fresh reviewer and the breaker (permissions and schema) read the exact head this commit makes. Their verdict, and the line to post with its full head SHA, come in the lane's answer to the Lead, not in this file: a commit here would move the head past what was reviewed.
3. **Read-first paths (P-600):** a new migration with a SECURITY DEFINER function (`config_case_counts`), the owner change of six trigger functions, and a change to `platform/audit/audit-event.ts` (the audit line's case lookup). Then label, mark ready, and merge as usual.
4. **Merge order:** the migration is stamped `20261207223000`, after main's newest `20261207184500`. If main gains a newer stamp first, CI's migration-slots check refuses it, and the lane re-dates it as part 3a did.
