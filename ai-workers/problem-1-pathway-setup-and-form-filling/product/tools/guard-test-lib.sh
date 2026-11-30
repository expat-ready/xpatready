# Shared by the guard tests (check-*.sh, founder 6 Nov ~03:00 IST: "make them hard rules"). Sourced, never run.
# ok NAME 1|0 DETAIL counts a result; finish prints the totals and exits 1 on any FAIL.
# docs_copy DIR makes a throwaway git copy holding check-docs.sh, a one-page STATE.md and nothing else.
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
finish() { echo "$pass passed, $fail failed"; [ "$fail" -eq 0 ]; exit $?; }
TOOLS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# OS-86 (review of #3923, Major): every test runs with its own empty account-switch state, never the machine's
# ~/.claude/xr-switch: a hook test must not be refused by a real open switch, nor count starts against the Lead's real caps.
export SWITCH_DIR; SWITCH_DIR=$(mktemp -d "${TMPDIR:-/tmp}/guard-switch.XXXXXXXX")
PRODREL="ai-workers/problem-1-pathway-setup-and-form-filling/product"
# Private split (PS-1b): a throwaway copy reads its own records, never the Lead's private copy on this machine.
unset XR_RECORDS; export PRIVATE_HOME_DIR="${TMPDIR:-/tmp}/no-private-home.$$"
# LR-174: no test reaches the Lead's real GitHub App key (~/.config/expat-ready/lead-app.pem); check-app-token.sh turns it on with a throwaway one.
export XR_APP=off
# LR-168 + LR-174 (review on #4092): no test pushes the Lead's real check stamp (lead-stamp.sh push from a copy that
# lane.sh calls the Lead's, on the Mac, would fake a Lead check on GitHub); a test that wants the push turns it on.
export LEAD_STAMP_PUSH=off
# P-863: a lane-start hook test reads no live open PRs for the lab cap (lab-cap.py): an empty list, so 0 lab lanes run,
# check-lab-cap.sh plants its own.
export LAB_PRS LAB_STARTS; LAB_PRS="$SWITCH_DIR/no-lab-prs.json"; echo '[]' > "$LAB_PRS"; LAB_STARTS="$SWITCH_DIR/lab-starts"
export LAB_START_MIN=-1   # the starts a hook test lets through are written to its own file and never counted (check-lab-cap.sh counts them)
docs_copy() {  # $1 dir → a git copy at $1 with product/tools/check-docs.sh and STATE.md (one current_lead line)
  mkdir -p "$1/$PRODREL/tools" && cp "$TOOLS/check-docs.sh" "$TOOLS/current-lead.sh" "$TOOLS/records-dir.sh" "$1/$PRODREL/tools/"
  git -C "$1" init -q -b main && git -C "$1" config user.email t@t && git -C "$1" config user.name t && git -C "$1" config commit.gpgsign false
  printf '# State\n\nupdated: %s IST by Lead 1\ncurrent_lead: local_aaa-0000-1111 Lead 1 · 6 Nov 01:00 IST\n' \
    "$(TZ=Asia/Kolkata date '+%Y-%m-%d %H:%M')" > "$1/$PRODREL/STATE.md"
  git -C "$1" add -A && git -C "$1" commit -qm init
}
