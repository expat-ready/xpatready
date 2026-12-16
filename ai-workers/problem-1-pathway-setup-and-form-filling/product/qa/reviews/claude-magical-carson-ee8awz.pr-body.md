Item: none (records). Shaping session **S2**, follow-up to batch 3 (#6319, merged). It fixes two rows from Copilot's two High findings on #6319. Both were checked on origin/main and both are right. #6319 was already in the merge queue, so the fixes come here instead of there.

* **DD-3:** the migration task is in the touch list without the old condition. `deploy/cdk/lib/service.ts:331-332` runs `./node_modules/.bin/prisma migrate deploy` on the serving `image`, so a pruned image needs that task pointed at the migrate stage. The Done when adds a cdk test that reads the task's image and command.
* **PF-4pcog:** client password sign-in is closed as well as token checks.
  * `client-identity/sign-in.ts:54` refuses unless the port is local.
  * `credential.ts:67-76` (`CognitoClientCredentialNotSetUp`) refuses prepare, setPassword and verify.
  * `config/settings.ts:50-51, 276-277` hold only the staff pool.
  * The touch list and Done when now name all three, and the size goes from M to L.

**Checks run on this head**
* `tools/check-docs.sh` exit 0.
* `task-spec.py PF-4pcog` exit 0.
* `records-only.sh` says yes.

No new rows. S2 scope is done: 22 rows shaped in #6259, #6311 and #6319, and 14 founder steps listed for the Lead.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqinQNRQAFEmbqxySZ
