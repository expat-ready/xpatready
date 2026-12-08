# PIPE-247e proposed change (refused in a runtime copy by stop-check.sh, P-314/P-521/P-387)

Apply in the tech lead's copy from the repository root: copy the block below into a file and run `git apply <file>`. Round 1 built and tested at 184d97cf31baf55ba1860370a9ea7f1bf1501a75; this version adds the round-1 review fixes and both fresh reviewers' fixes (self-test 28/28, write-token.py 0 findings, check-workflow-security.sh 24/24). `git apply --check` passes on main 61972a74c. The lead skill is then 10,296 bytes, 56 over the 10 KB check-docs limit (main is already 10,236): the tech lead trims it.

```diff
diff --git a/.claude/skills/enforcer/SKILL.md b/.claude/skills/enforcer/SKILL.md
index 77bbac8351..bd8d04ed7d 100644
--- a/.claude/skills/enforcer/SKILL.md
+++ b/.claude/skills/enforcer/SKILL.md
@@ -51,5 +51,5 @@ Never push (the script's own stamp ref is the one exception), label, comment, me
 | C21 | Cloud push health: the newest canary and every cloud session (`session_...`, active in 60 min) report no push 403 or `permissions.push` false. The canary's brief ends with one line, `CANARY PUSH: ok` or `CANARY PUSH: refused <code>`; its last such line decides (none: only git and GitHub error words count) | canary list_events, list_sessions, sessions-live.json | red, founder: claude.ai Settings, Connectors, GitHub: disconnect and connect again (the 6 Dec three-hour stall), then the desk starts a canary |
 
 Report (the script prints it): 🟢 automatic (PASS), 🟡 still manual (FAIL the Lead does by hand), 🔴 needs action (who and the founder's exact step). The founder's push: a red finding at once, the same finding again only after 60 min or when it changes (the stamp carries `red <Cnn>:<sig> at <epoch>`); otherwise once, on the scheduled :14 run (minute 05-25) of 09, 13, 17 and 21 IST.
-Each run pushes an empty-tree commit to `refs/heads/enforcer/stamp` (message: IST time, FAIL count), so a GitHub alarm can push the founder when no report came in 45 min.
-Not checks, because something else enforces them already: the Lead's check stamp alarm (`lead-gap.yml` on GitHub) and the Lead copy's age (`lead-age.sh recut` in the session-start hook). A529: remove a check when GitHub or a hook enforces it; never more than 21 (A553 raised A529's 15 by its five; C21 added by the founder 6 Dec night). Test: `bash enforcer.sh --self-test` covers C02, C16-C21, the ids, the own folder and the GitHub hosts.
+Each run pushes an empty-tree commit to `refs/heads/enforcer/stamp` (message: IST time, FAIL count), so the GitHub alarm `lead-gap.yml` (every 10 min, no Mac; `lead-gap.py`, PIPE-247e) pages the founder (an issue mentioning the repository variable LEAD_GAP_PAGE) when no report came in 45 min.
+Not checks, because something else enforces them already: the Lead's check stamp alarm (`lead-gap.yml` on GitHub, restored by PIPE-247e after the 3 Dec switch deleted it) and the Lead copy's age (`lead-age.sh recut` in the session-start hook). A529: remove a check when GitHub or a hook enforces it; never more than 21 (A553 raised A529's 15 by its five; C21 added by the founder 6 Dec night). Test: `bash enforcer.sh --self-test` covers C02, C16-C21, the ids, the own folder and the GitHub hosts.
diff --git a/.claude/skills/lead/SKILL.md b/.claude/skills/lead/SKILL.md
index e63e72798c..12860b0e6f 100644
--- a/.claude/skills/lead/SKILL.md
+++ b/.claude/skills/lead/SKILL.md
@@ -52,7 +52,7 @@ In WAY-OF-WORKING "Questions and stuck" (with `tools/flow-measure.py`, P-371); r
 * One row per session. Every brief carries decision IDs, a testable "Done when" with "stop after N tries" (LR-121) and rules: Opus reviews (P-303), breaker only for money, schema, permissions, new screens; diff-only re-review; label after Approve (P-277); merge main only on conflict (P-270); live AI off; questions as "Question for the tech lead" PR comments. A session ends when its PR is labelled.
 * When nothing merges, measure machine waits first (a batch's final `ci` job queues even after its shards pass). A red CI part: WAY-OF-WORKING "Where checks run" (re-run it alone, P-371). Never cancel a CI run (the guard refuses it): re-run or re-queue.
 * Forecasts, sidebar, archiving (merged row, nothing unpushed) and worktree clean-up: P/`WAY-OF-WORKING.md` "Tech lead housekeeping".
-* **Hand-over by standby (founder, 2 Nov, P-286):** keep two idle standby Leads, started in a founder-typed turn (local, `use_worktree: false`, "Lead N+1 · standby", idle till "take over now"). **Each standby keeps a 10-min check, exactly `run lead-watch gap`**: on exit 1 (no Lead check in 15 min) it sends the founder one push notification per gap and messages the current Lead; no answer by 30 min → the lowest-numbered standby takes over (the other only notifies). At the first check after 200k beyond your start read (P-446), refresh `RULES.md` (P-440), then **update `current_lead:` first** (`current_lead: <standby id> Lead N+1 · <date> <time> IST` in STATE.md on your `lead/*` branch, read by `tools/current-lead.sh`; push), message each running local lane "Current Lead is now Lead N+1 (<id>)", rewrite STATE, SendMessage the standby "take over now". **The new Lead's first action is creating its check** (session start recuts, LR-156), then CronDelete its gap check; sends you its CronList, renames itself "Lead N+1 · <date> <IST start>", invokes this skill, steers lanes by message (new sessions only for work no lane covers) and tops standbys up to two at the founder's next typed turn. **Only after the new Lead's CronList shows its check** CronDelete yours and rename yourself "Lead N · <date> <IST start> (ended)". STATE "Leads, in order": "Lead N (series S, <id>)" (P-433). No standby → keep going, hand over at the founder's next typed turn.
+* **Hand-over by standby (founder, 2 Nov, P-286):** keep two idle standby Leads, started in a founder-typed turn (local, `use_worktree: false`, "Lead N+1 · standby", idle till "take over now"). **Each standby keeps a 10-min check, exactly `run lead-watch gap`**: on exit 1 (no Lead check in 15 min) it sends the founder one push notification per gap and messages the current Lead; no answer by 30 min → the lowest-numbered standby takes over (the other only notifies). At ~70% context or 200k past your start read, whichever is first (P-973 (e), P-446; leaner checks: `lead-watch.sh lite`), refresh `RULES.md` (P-440), then **update `current_lead:` first** (`current_lead: <standby id> Lead N+1 · <date> <time> IST` in STATE.md on your `lead/*` branch, read by `tools/current-lead.sh`; push), message each running local lane "Current Lead is now Lead N+1 (<id>)", rewrite STATE, SendMessage the standby "take over now". **The new Lead's first action is creating its check** (session start recuts, LR-156), then CronDelete its gap check; sends you its CronList, renames itself "Lead N+1 · <date> <IST start>", invokes this skill, steers lanes by message (new sessions only for work no lane covers) and tops standbys up to two at the founder's next typed turn. **Only after the new Lead's CronList shows its check** CronDelete yours and rename yourself "Lead N · <date> <IST start> (ended)". STATE "Leads, in order": "Lead N (series S, <id>)" (P-433). No standby → keep going, hand over at the founder's next typed turn.
 
 ## Talking to the founder
 Plain business words, short. All times in IST (P-302). Say what changed, merged and is visible on the demo, and at most three asks, each with a recommendation. Write unasked only for a decision, a risk or a spend. For a full report, run lead-watch in full mode.
diff --git a/.github/workflows/lead-gap-test.yml b/.github/workflows/lead-gap-test.yml
new file mode 100644
index 0000000000..f45c604d05
--- /dev/null
+++ b/.github/workflows/lead-gap-test.yml
@@ -0,0 +1,42 @@
+# PIPE-247e: the Lead-gap alarm's test on GitHub, with no Mac: on a PR that changes the alarm, its decision table
+# (lead-gap.py --self-test: a 46-min Lead stamp, a 50-min Enforcer stamp, a missing and a future stamp and the 999-min
+# test gap all page; a recovery closes; both stamp readers on fixtures), a dry run of the test gap (it prints the issue
+# it would open) and a dry run that reads both real stamps; nothing is written: this job's token is read-only. The alarm: lead-gap.yml.
+name: lead-gap-test
+on:
+  pull_request:
+    paths:
+      - .github/workflows/lead-gap.yml
+      - .github/workflows/lead-gap-test.yml
+      - ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py
+permissions: {}
+jobs:
+  self-test:
+    runs-on: ubuntu-latest
+    timeout-minutes: 5
+    permissions: { contents: read, issues: read }
+    steps:
+      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
+        with:
+          persist-credentials: false
+          sparse-checkout: ai-workers/problem-1-pathway-setup-and-form-filling/product/tools
+      - name: decision table (must pass)
+        run: python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py --self-test
+      - name: test gap, dry run (must say GAP and action open or wait)
+        env:
+          GH_TOKEN: ${{ github.token }}
+          REPO: ${{ github.repository }}
+        run: |
+          out=$(python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py run --dry-run --test-gap)
+          printf '%s\n' "$out"
+          grep -qE '^verdict  GAP · action (open|wait|remind)' <<<"$out"
+          ! grep -q '/statuses/' <<<"$out"   # a drill never sets a status on main
+      - name: both stamps readable from GitHub (real readers, dry run; passes whether or not the Mac is awake)
+        env:
+          GH_TOKEN: ${{ github.token }}
+          REPO: ${{ github.repository }}
+        run: |
+          out=$(python3 -I ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py run --dry-run)
+          printf '%s\n' "$out"
+          grep -q '^verdict ' <<<"$out"
+          ! grep -q 'no stamp could be read' <<<"$out"
diff --git a/.github/workflows/lead-gap.yml b/.github/workflows/lead-gap.yml
new file mode 100644
index 0000000000..c7985993d9
--- /dev/null
+++ b/.github/workflows/lead-gap.yml
@@ -0,0 +1,50 @@
+# PIPE-247e (P-973 (e); LR-168, A455, A530 (4)): the off-Mac Lead-gap alarm, restored after the 3 Dec switch deleted
+# it (1c18d1a69f; the Enforcer skill still named it). Every 10 min GitHub judges the two stamps the Mac pushes (the
+# Lead's check stamp on lead/check-stamp, the Enforcer's on enforcer/stamp) and, when either is over its limit
+# (repository variables LEAD_GAP_MAX, ENFORCER_GAP_MAX, minutes, default 45), pages the founder: one open issue
+# labelled lead-gap that mentions @LEAD_GAP_PAGE (a repository variable: the founder's login, so no name is in a file),
+# a reminder every 60 min while the gap lasts, closed with "recovered" when both are fresh. Plus the commit status
+# lead-check-gap on main's tip. Rules and test: product/tools/lead-gap.py (--self-test, run by lead-gap-test.yml on a PR).
+# workflow_dispatch with test_gap: both stamps judged 999 min old, a "[TEST]" page: the Done when's test gap, no Mac.
+# Main's copy only (schedule and dispatch run the default branch's file): no branch can change this job. The run never
+# fails (a red scheduled run mails its owner: no email, A455). Risk: GitHub can run a schedule late (OS-83: 8-11 hours
+# from 18 to 26 Nov), so the page can be late by that much. US$0 beyond Actions minutes.
+name: lead-gap
+on:
+  schedule:
+    - cron: "*/10 * * * *"
+  workflow_dispatch:
+    inputs:
+      test_gap:
+        description: "Drill: judge both stamps as 999 min old and send a [TEST] page"
+        type: boolean
+        default: false
+permissions: {}
+concurrency:
+  group: lead-gap
+  cancel-in-progress: false
+jobs:
+  gap:
+    runs-on: ubuntu-latest
+    timeout-minutes: 5
+    permissions: { contents: read, issues: write, statuses: write }
+    steps:
+      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
+        continue-on-error: true   # a failed checkout must not turn the run red; the next step then warns
+        with:
+          ref: main
+          persist-credentials: false
+          sparse-checkout: ai-workers/problem-1-pathway-setup-and-form-filling/product/tools
+      - name: judge the stamps; page the founder on a gap (never fails the run)
+        env:
+          GH_TOKEN: ${{ github.token }}
+          REPO: ${{ github.repository }}
+          LEAD_GAP_PAGE: ${{ vars.LEAD_GAP_PAGE }}
+          LEAD_GAP_MAX: ${{ vars.LEAD_GAP_MAX }}
+          ENFORCER_GAP_MAX: ${{ vars.ENFORCER_GAP_MAX }}
+          TEST_GAP: ${{ inputs.test_gap }}
+        run: |
+          t=""; [ "$TEST_GAP" = true ] && t=--test-gap
+          f=ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py
+          [ -r "$f" ] || { echo "::warning title=lead-gap::$f could not be checked out: no judgement this run"; exit 0; }
+          python3 -I "$f" run $t || true
diff --git a/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py b/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py
new file mode 100644
index 0000000000..0dbb0b39b6
--- /dev/null
+++ b/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-gap.py
@@ -0,0 +1,314 @@
+#!/usr/bin/env python3
+"""The off-Mac Lead-gap alarm (PIPE-247e, P-973 (e); LR-168, A455, A530 (4)): GitHub, not a Mac, pages the founder
+when no Lead check (or no Enforcer run) has landed for a set time.
+
+Run every 10 min by .github/workflows/lead-gap.yml (main's copy; lead-gap.yml was deleted 3 Dec in 1c18d1a69f, and the
+Enforcer skill still named it). It reads the two stamps the Mac pushes:
+  * the Lead's check stamp, lead-check-stamp.json on branch lead/check-stamp (lead-stamp.sh push, end of every
+    lead-watch and lead-watch-lite run), field "epoch";
+  * the Enforcer's stamp, branch enforcer/stamp (enforcer.sh, every run), "epoch N" in the commit message, else the
+    commit's date.
+A stamp older than its limit (LEAD_GAP_MAX, ENFORCER_GAP_MAX, minutes, default 45: a 30-min check plus up to 15 min of
+scheduler offset, G-7, the Enforcer skill's "45 min"), missing, unreadable or in the future is a gap.
+
+The page: one open issue labelled lead-gap (opened by the workflow's token), mentioning @LEAD_GAP_PAGE (a repository
+variable holding the founder's login or a team, so no name is in a file; unset: the issue alone, which reaches the
+repository's watchers). GitHub sends a mention to the person's GitHub Mobile app and inbox. While the gap lasts the
+issue gets one reminder comment, with the mention, every REPAGE_MIN (60); when both stamps are fresh again it gets a
+"recovered" comment and is closed. Also the commit status "lead-check-gap" on main's tip (the old signal). No email:
+the run itself never fails (a red scheduled run mails its owner, A455). Changes nothing else; US$0.
+
+  python3 -I lead-gap.py run [--dry-run] [--test-gap]   GH_TOKEN, REPO; prints each action; exit 0 always
+  python3 -I lead-gap.py --self-test                    the decision table on fixed times; exit 0 pass, 1 fail
+--test-gap judges both stamps as 999 min old (the Done when's test gap: the page fires with no Mac); its issue title
+starts "[TEST]", and the next scheduled run closes it if the real stamps are fresh.
+"""
+import json, os, re, sys, time, urllib.error, urllib.request
+from datetime import datetime, timezone, timedelta
+
+IST = timezone(timedelta(hours=5, minutes=30))
+LABEL = "lead-gap"
+BOT = "github-actions[bot]"
+SKEW = 300  # seconds a stamp may be ahead of the runner's clock (enforcer.sh allows 300 s)
+PAGE_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(?:/[A-Za-z0-9_.-]{1,100})?$")
+
+
+def ist(epoch):
+    return datetime.fromtimestamp(epoch, IST).strftime("%d %b %H:%M IST")
+
+
+def intenv(name, default):
+    v = os.environ.get(name, "").strip()
+    return int(v) if v.isdigit() and int(v) > 0 else default
+
+
+def judge(name, epoch, now, limit):
+    """(ok, line) for one stamp."""
+    if epoch is None:
+        return False, f"{name}: no stamp could be read (missing or unreadable)"
+    if epoch - now > SKEW:
+        return False, f"{name}: stamp {(epoch - now) // 60} min in the future ({ist(epoch)})"
+    age = max(0, now - epoch) // 60   # a stamp up to SKEW s ahead (the Mac's clock) is fresh, as enforcer.sh allows
+    if age > limit:
+        return False, f"{name}: last {age} min ago at {ist(epoch)} (over {limit} min)"
+    return True, f"{name}: last {age} min ago at {ist(epoch)}"
+
+
+def decide(now, lead, enf, issue, lead_max=45, enf_max=45, repage=60):
+    """The whole alarm as data. lead/enf: epochs or None. issue: None or {"number", "last_page": epoch}.
+    Returns (gap, lines, action) with action one of: none, open, remind, wait, close."""
+    lok, ll = judge("Lead check", lead, now, lead_max)
+    eok, el = judge("Enforcer run", enf, now, enf_max)
+    gap = not (lok and eok)
+    if gap:
+        if issue is None:
+            action = "open"
+        elif now - issue["last_page"] >= repage * 60:
+            action = "remind"
+        else:
+            action = "wait"
+    else:
+        action = "close" if issue is not None else "none"
+    return gap, [ll, el], action
+
+
+def page_line(login):
+    if login and PAGE_RE.match(login):
+        return f"@{login} "
+    return ""
+
+
+# ---------------------------------------------------------------- GitHub (thin; every call's failure is reported, never raised)
+class GH:
+    def __init__(self, token, repo, dry):
+        self.token, self.repo, self.dry = token, repo, dry
+        self.api = f"https://api.github.com/repos/{repo}"
+
+    def call(self, method, path, body=None, raw=False):
+        req = urllib.request.Request(self.api + path, method=method,
+                                     data=json.dumps(body).encode() if body is not None else None)
+        req.add_header("Authorization", f"Bearer {self.token}")
+        req.add_header("Accept", "application/vnd.github.raw+json" if raw else "application/vnd.github+json")
+        req.add_header("X-GitHub-Api-Version", "2022-11-28")
+        try:
+            with urllib.request.urlopen(req, timeout=20) as r:
+                data = r.read()
+                return data.decode() if raw else (json.loads(data) if data else {})
+        except (urllib.error.URLError, OSError, ValueError) as e:
+            print(f"note  {method} {path}: {e}")
+            return None
+
+    def write(self, method, path, body):
+        if self.dry:
+            print(f"dry-run  would {method} {path}: {json.dumps(body)[:300]}")
+            return {}
+        return self.call(method, path, body)
+
+
+def lead_epoch(gh):
+    return parse_lead(gh.call("GET", "/contents/lead-check-stamp.json?ref=lead/check-stamp", raw=True))
+
+
+def parse_lead(raw):
+    try:
+        e = json.loads(raw)["epoch"]
+        return e if isinstance(e, int) and not isinstance(e, bool) else None
+    except (TypeError, ValueError, KeyError):
+        return None
+
+
+def enforcer_epoch(gh):
+    return parse_enforcer(gh.call("GET", "/commits/enforcer/stamp"))
+
+
+def parse_enforcer(c):
+    if not isinstance(c, dict):
+        return None
+    m = re.search(r"\bepoch (\d{9,11})\b", (c.get("commit") or {}).get("message") or "")
+    if m:
+        return int(m.group(1))
+    d = ((c.get("commit") or {}).get("committer") or {}).get("date")
+    try:
+        return int(datetime.strptime(d, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp())
+    except (TypeError, ValueError):
+        return None
+
+
+def open_issue(gh, now=None, repage=60):
+    """The newest open lead-gap issue the workflow opened, with the time of its last page (its last bot comment)."""
+    # Found by creator and title, never by the label alone: GitHub may drop a label a token cannot create (fresh review I1).
+    items = gh.call("GET", "/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100")
+    if not isinstance(items, list):
+        return None, False
+    items = [i for i in items if "pull_request" not in i and (i.get("user") or {}).get("login") == BOT
+             and "Lead-gap alarm" in (i.get("title") or "")]
+    if not items:
+        return None, True
+    i = items[0]
+    ts = lambda s: int(datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).timestamp())
+    last = ts(i["created_at"])
+    since = datetime.fromtimestamp((now or int(time.time())) - 2 * repage * 60, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
+    cs = gh.call("GET", f"/issues/{i['number']}/comments?since={since}&per_page=100")   # only the window: never cut off
+    if isinstance(cs, list):
+        for c in cs:
+            if (c.get("user") or {}).get("login") == BOT and "still no" in (c.get("body") or ""):
+                last = max(last, ts(c["created_at"]))
+    return {"number": i["number"], "last_page": last}, True
+
+
+def run(dry, test_gap):
+    token, repo = os.environ.get("GH_TOKEN", ""), os.environ.get("REPO", "")
+    if not token or not repo:
+        print("note  GH_TOKEN or REPO not set: nothing judged")
+        return 0
+    gh = GH(token, repo, dry)
+    now = int(time.time())
+    lmax, emax, rep = intenv("LEAD_GAP_MAX", 45), intenv("ENFORCER_GAP_MAX", 45), intenv("REPAGE_MIN", 60)
+    if test_gap:
+        lead = enf = now - 999 * 60
+    else:
+        lead, enf = lead_epoch(gh), enforcer_epoch(gh)
+    issue, listed = open_issue(gh, now, rep)
+    if not listed:
+        print("note  open lead-gap issues could not be listed: no page this run (the next run tries again)")
+    gap, lines, action = decide(now, lead, enf, issue, lmax, emax, rep)
+    oks = [judge("", lead, now, lmax)[0], judge("", enf, now, emax)[0]]
+    if not listed and action in ("open", "close"):
+        action = "wait"
+    run_url = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{repo}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '0')}"
+    who = page_line(os.environ.get("LEAD_GAP_PAGE", "").strip())
+    test = "[TEST] " if test_gap else ""
+    print(f"verdict  {'GAP' if gap else 'ok'} · action {action}" + (" · test gap (both stamps judged 999 min old)" if test_gap else ""))
+    for ln in lines:
+        print(f"  {ln}")
+    detail = "\n".join(f"- {ln}" for ln in lines)
+    step = ("Say **take over now** to the lowest-numbered standby Lead, or open `/lead` in the main copy on the Mac "
+            "(lead skill, P-286). If the Enforcer line is the late one, check the Mac's scheduled task enforcer-30min.")
+    if action == "open":
+        body = (f"{who}{test}A check stamp is late on GitHub (the Lead's check, the Enforcer's run, or both), with or without a Mac running.\n\n{detail}\n\n"
+                f"{step}\n\nThis issue closes itself when both stamps are fresh again. Run: {run_url}\n\n"
+                f"_The off-Mac Lead-gap alarm (lead-gap.yml, PIPE-247e)._"
+                + ("" if who else "\n\n_No repository variable LEAD_GAP_PAGE is set, so nobody is mentioned: only the repository's watchers are notified._"))
+        late = "; ".join(ln for ln, ok in zip(lines, oks) if not ok)
+        gh.write("POST", "/issues", {"title": f"{test}Lead-gap alarm: {late}"[:200],
+                                     "body": body, "labels": [LABEL]})
+    elif action == "remind":
+        gh.write("POST", f"/issues/{issue['number']}/comments",
+                 {"body": f"{who}{test}Gap still open: still no fresh stamp.\n\n{detail}\n\n{step}\n\nRun: {run_url}"})
+    elif action == "close":
+        gh.write("POST", f"/issues/{issue['number']}/comments",
+                 {"body": f"Recovered: both stamps are fresh again.\n\n{detail}\n\nRun: {run_url}"})
+        gh.write("PATCH", f"/issues/{issue['number']}", {"state": "closed", "state_reason": "completed"})
+    # The old signal, kept: the commit status on main's tip (never for a test gap: it would turn main red for a drill).
+    tip = None if test_gap else gh.call("GET", "/commits/main")
+    if test_gap:
+        print("note  test gap: no commit status set on main")
+    sha = tip.get("sha") if isinstance(tip, dict) else None
+    if test_gap:
+        pass
+    elif sha and re.fullmatch(r"[0-9a-f]{40}", sha):
+        gh.write("POST", f"/statuses/{sha}", {"state": "failure" if gap else "success", "context": "lead-check-gap",
+                                              "description": ("; ".join(lines))[:140], "target_url": run_url})
+    else:
+        print("note  main's tip could not be read: no commit status set")
+    summ = os.environ.get("GITHUB_STEP_SUMMARY")
+    if summ:
+        with open(summ, "a") as f:
+            f.write(f"**lead-gap:** {'GAP' if gap else 'ok'}, action {action}{' (test gap)' if test_gap else ''}\n\n{detail}\n")
+    return 0
+
+
+def self_test():
+    now = 1_796_772_379  # 9 Dec 04:56 IST
+    m = 60
+    cases = [
+        # (name, lead age min, enforcer age min, issue last page min ago or None, want gap, want action)
+        ("both fresh, no issue", 10, 5, None, False, "none"),
+        ("both at the limit", 45, 45, None, False, "none"),
+        ("Lead 46 min: page", 46, 5, None, True, "open"),
+        ("Enforcer 50 min: page", 10, 50, None, True, "open"),
+        ("test gap 999 min: page", 999, 999, None, True, "open"),
+        ("Lead stamp missing: page", None, 5, None, True, "open"),
+        ("stamp 6 min in the future: page", -6, 5, None, True, "open"),
+        ("gap, paged 20 min ago: wait", 60, 5, 20, True, "wait"),
+        ("gap, paged 60 min ago: remind", 120, 5, 60, True, "remind"),
+        ("recovered: close", 3, 3, 30, False, "close"),
+        ("Lead stamp 30 s ahead (clock skew): fresh", -0.5, 5, None, False, "none"),
+        ("Lead stamp 10 min ahead: page", -10, 5, None, True, "open"),
+    ]
+    bad = 0
+    for name, la, ea, lp, wg, wa in cases:
+        lead = None if la is None else int(now - la * m)
+        enf = None if ea is None else int(now - ea * m)
+        issue = None if lp is None else {"number": 1, "last_page": now - lp * m}
+        gap, lines, action = decide(now, lead, enf, issue)
+        ok = gap == wg and action == wa
+        bad += not ok
+        print(f"{'PASS' if ok else 'FAIL'}  {name}: gap {gap} action {action}" + ("" if ok else f" (want {wg} {wa}) {lines}"))
+    for login, want in (("someone", "@someone "), ("an-org/a-team", "@an-org/a-team "), ("", ""), ("x; rm -rf", ""), ("@x", "")):
+        ok = page_line(login) == want
+        bad += not ok
+        print(f"{'PASS' if ok else 'FAIL'}  mention for {login!r}: {page_line(login)!r}")
+    class Stub:   # the create-then-find loop: the bot's open issue (label dropped) is found, so no second page
+        def __init__(self, issues, comments=()):
+            self.issues, self.comments = issues, list(comments)
+        def call(self, method, path, body=None, raw=False):
+            if "/comments?since=" in path:
+                return self.comments
+            if not path.startswith("/issues?"):
+                return []
+            got = self.issues   # filtered as GitHub filters: a labels= query drops an issue whose label was dropped
+            if "labels=" in path:
+                got = [i for i in got if LABEL in [x.get("name") for x in i.get("labels", [])]]
+            if "creator=" in path:
+                got = [i for i in got if (i.get("user") or {}).get("login") == BOT]
+            return got
+    found, listed = open_issue(Stub([{"number": 7, "title": "Lead-gap alarm: Lead check: last 50 min ago", "labels": [],
+                                      "user": {"login": BOT}, "created_at": "2026-12-08T23:00:00Z"}]), now, 60)
+    other, _ = open_issue(Stub([{"number": 8, "title": "Something else", "user": {"login": BOT}, "created_at": "2026-12-08T23:00:00Z"},
+                                {"number": 9, "title": "Lead-gap alarm: x", "user": {"login": "someone"}, "created_at": "2026-12-08T23:00:00Z"}]), now, 60)
+    act = decide(now, now - 60 * m, now, found)[2] if found else "open"
+    iso = lambda e: datetime.fromtimestamp(e, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
+    old = {"number": 7, "title": "Lead-gap alarm: x", "user": {"login": BOT}, "created_at": iso(now - 90 * m)}
+    botc = {"user": {"login": BOT}, "body": "Gap still open: still no fresh stamp.", "created_at": iso(now - 20 * m)}
+    manc = {"user": {"login": "someone"}, "body": "still no news?", "created_at": iso(now - 5 * m)}
+    r1, _ = open_issue(Stub([old], [botc, manc]), now, 60)
+    r2, _ = open_issue(Stub([old], [manc]), now, 60)
+    a1 = decide(now, now - 120 * m, now, r1)[2] if r1 else "?"
+    a2 = decide(now, now - 120 * m, now, r2)[2] if r2 else "?"
+    for name, ok in (("open issue without its label is found (no second page)", listed and found and found["number"] == 7 and act in ("wait", "remind")),
+                     ("other bot issues and a person's look-alike are not the alarm's", other is None),
+                     ("bot reminder 20 min ago, issue 90 min old: wait (no page every run)", a1 == "wait"),
+                     ("only a person's 'still no' comment, issue 90 min old: remind", a2 == "remind")):
+        bad += not ok
+        print(f"{'PASS' if ok else 'FAIL'}  {name}")
+    readers = [
+        ("Lead stamp as lead-stamp.sh writes it", parse_lead('{"epoch": 1796772379, "ist": "09 Dec 04:56 IST", "head": "ab", "behind": 0}'), 1796772379),
+        ("Lead stamp unreadable", parse_lead("not json"), None),
+        ("Lead stamp epoch a string", parse_lead('{"epoch": "1796772379"}'), None),
+        ("Lead stamp not fetched", parse_lead(None), None),
+        ("Enforcer stamp as enforcer.sh writes it", parse_enforcer({"commit": {"message": "enforcer 09 Dec 04:57 IST epoch 1796772379: 9 FAIL (0 red)", "committer": {"date": "2026-12-08T23:27:52Z"}}}), 1796772379),
+        ("Enforcer stamp without epoch: commit date", parse_enforcer({"commit": {"message": "enforcer", "committer": {"date": "2026-12-08T23:27:52Z"}}}), 1796772472),
+        ("Enforcer stamp not fetched", parse_enforcer(None), None),
+    ]
+    for name, got, want in readers:
+        ok = got == want
+        bad += not ok
+        print(f"{'PASS' if ok else 'FAIL'}  {name}: {got}" + ("" if ok else f" (want {want})"))
+    print(f"lead-gap self-test: {len(cases) + 9 + len(readers) - bad} PASS, {bad} FAIL")
+    return 1 if bad else 0
+
+
+if __name__ == "__main__":
+    a = sys.argv[1:]
+    if a[:1] == ["--self-test"]:
+        sys.exit(self_test())
+    if a[:1] == ["run"]:
+        try:
+            sys.exit(run("--dry-run" in a, "--test-gap" in a))
+        except Exception as e:  # the run never fails (A455): a red scheduled run mails its owner
+            print(f"::warning title=lead-gap::the alarm could not run: {type(e).__name__}: {e}")
+            sys.exit(0)
+    print(__doc__.strip().splitlines()[0])
+    print("usage: lead-gap.py run [--dry-run] [--test-gap] | --self-test")
+    sys.exit(2)
```
