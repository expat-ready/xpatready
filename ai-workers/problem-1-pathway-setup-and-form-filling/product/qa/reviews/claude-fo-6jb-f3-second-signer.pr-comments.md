Reviewer: Approve eaa36ec3f4565ad8f33c58e48c9939889207332d

Question for the tech lead: I recommend dispatching walks-boldsign on this branch: `gh workflow run walks-boldsign.yml --ref claude/fo-6jb-f3-second-signer`. Note that the workflow self-check says "the job runs on main only", so it may refuse a branch. If it does, merge this PR on green ci, which is safe because it is test-only, and dispatch on main.
