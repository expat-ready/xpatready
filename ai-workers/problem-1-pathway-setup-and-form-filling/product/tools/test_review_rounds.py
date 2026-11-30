#!/usr/bin/env python3
"""Tests for review-rounds.py (ENF-783a, P-783 (1), P-293): a test PR with a third reviewer round fails; the same PR
with the Lead's "Lead allows round 3:" line passes, and so does one with a fresh reviewer's decision (Lead 17). Runs the tool as `python3 -I` on comment files. US$0, no network.
  python3 -I product/tools/test_review_rounds.py
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SHA = "0123456789abcdef0123456789abcdef01234567"
SHA2 = "fedcba9876543210fedcba9876543210fedcba98"


def c(body, assoc="MEMBER", login="builder", typ="User", cid=1):
    return {"id": cid, "body": body, "author_association": assoc, "user": {"login": login, "type": typ}}


def run(comments):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(comments, f)
    try:
        r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "review-rounds.py"), "--comments", f.name],
                           capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr
    finally:
        os.unlink(f.name)


R1 = c("Reviewer: Changes\n\nMajor: the ETA ignores the cycle end.", cid=1)
R2 = c("**Reviewer: Approve %s**\n\nRe-review read only the diff." % SHA, cid=2)
R3 = c("Reviewer: Approve %s" % SHA2, cid=3)                      # a new head: a real third round


class ReviewRounds(unittest.TestCase):
    def test_two_rounds_pass(self):
        rc, out = run([R1, c("progress note"), R2])
        self.assertEqual(rc, 0, out)
        self.assertIn("OK: 2 reviewer round(s), limit 2", out)

    def test_third_round_fails(self):
        rc, out = run([R1, R2, R3])
        self.assertEqual(rc, 1, out)
        self.assertIn("REFUSED: 3 reviewer rounds, limit 2", out)
        self.assertIn('"Lead allows round 3: <reason>"', out)

    def test_third_round_passes_with_the_leads_line(self):
        rc, out = run([R1, R2, c("Lead allows round 3: the fix after the failed batch is one line; same reviewer.",
                                 assoc="OWNER", login="lead"), R3])
        self.assertEqual(rc, 0, out)
        self.assertIn("Lead allowed up to 3", out)

    def test_round_3_allowance_does_not_cover_round_4(self):
        rc, out = run([R1, R2, c("Lead allows round 3: ok", assoc="OWNER"), R3, c("Reviewer: Changes", cid=4)])
        self.assertEqual(rc, 1, out)
        self.assertIn('"Lead allows round 4: <reason>"', out)

    def test_outsiders_and_bots_count_for_nothing(self):
        spam = [c("Reviewer: Changes", assoc="NONE", login="stranger"), c("Reviewer: Block", assoc="CONTRIBUTOR"),
                c("Reviewer: Changes", assoc="NONE", login="github-actions[bot]", typ="Bot")]
        self.assertEqual(run([R1, R2] + spam)[0], 0)
        fake = c("Lead allows round 3: me", assoc="NONE", login="stranger")
        self.assertEqual(run([R1, R2, fake, R3])[0], 1)          # an outsider cannot allow a round

    def test_mentions_are_not_verdicts(self):
        guard = c('The label came off. To label again: the PR gets a comment line "Reviewer: Approve" followed by the '
                  "new head's SHA.\nNeeds a `Reviewer: Approve <head>` line.", assoc="MEMBER")
        self.assertEqual(run([R1, R2, guard])[0], 0)              # mid-sentence and quoted mentions do not count
        self.assertEqual(run([R1, R2, c("Reviewer: Approved", cid=9)])[0], 1)
        self.assertEqual(run([R1, R2, c("> Reviewer: changes requested", cid=9)])[0], 1)

    def test_one_comment_is_one_round(self):
        self.assertEqual(run([c("Reviewer: Changes\nReviewer: Changes\nReviewer: Approve x")])[0], 0)

    # Lanes' "Ready for Lead read" status comments repeat the reviewer's verdict (#3506, #3819; Lead 12, 28 Nov).
    def test_3819_ready_comments_repeating_an_approve_are_not_rounds(self):
        a, b, p = "4b2d7ccbf318a11c5bf280bfb4f180f7f3bf6aec", "771fec06570e164af8a2b24b989132cef6e1821c", \
            "759dab35482513d12bcbd5817849f2e152c353ef"
        cs = [c("Reviewer: Approve %s\n\n* Blocker: fixed." % a, cid=1),
              c("Independent review (fresh context): diff-only.\n\nReviewer: Approve %s\n\n* Scope: 5 files." % b, cid=2),
              c("Ready for Lead read %s\n\n**Checks:** green.\n\n**Reviewer:** Approve %s (fresh Opus, diff-only)."
                % (b, b), cid=3),
              c("Reviewer: Approve %s\n\n1. Diff scope: 1 file." % p, cid=4),
              c("Lead allows round 3: the diff-only re-review of the pin commit.", assoc="OWNER", login="lead"),
              c("Ready for Lead read %s\n\n**Checks:** 24/0.\n\n**Reviewer:** Approve %s" % (p, p[:9]), cid=5)]
        rc, out = run(cs)
        self.assertEqual(rc, 0, out)
        self.assertIn("OK: 3 reviewer round(s), limit 3", out)

    def test_3506_ready_comment_after_changes_and_reapprove(self):
        shas = ["672da5809b5925113a65e5d434ee7b627b9dba5e", "986e4137e2af1993e59a94284bd5415d8759f270"]
        last = "75aa210069b87ca6d20be120b248af0a3f4d9cd7"
        cs = [c("Reviewer: Approve %s\n\nFresh Opus reviewer." % s, cid=i) for i, s in enumerate(shas)]
        cs += [c("Lead allows round 4: merge-of-main checks only.", assoc="OWNER", login="lead"),
               c("Reviewer: Changes requested\n\n* git diff: only the PR's files.", cid=7),
               c("Reviewer: Approve %s" % last, cid=8),
               c("Ready for Lead read %s\n\n**Reviewer:** Approve %s" % (last, last), cid=9)]
        rc, out = run(cs)
        self.assertEqual(rc, 0, out)
        self.assertIn("OK: 4 reviewer round(s), limit 4", out)
        self.assertEqual(run(cs[:2] + cs[3:])[0], 1)             # without the allowance, round 4 is still refused

    def test_repeats_still_count_when_they_are_real_rounds(self):
        a = "a" * 40
        self.assertEqual(run([c("Reviewer: Approve %s" % a), c("Ready for Lead read\nReviewer: Approve %s" % a)])[0], 0)
        self.assertIn("1 reviewer round(s)", run([c("Reviewer: Approve %s" % a), c("Reviewer: Approve %s" % a[:7])])[1])
        new = run([c("Reviewer: Approve %s" % a), c("Reviewer: Approve %s" % ("b" * 40)), c("Reviewer: Approve")])
        self.assertIn("REFUSED: 3 reviewer rounds", new[1])         # a new SHA, or no SHA, is a new round
        back = run([c("Reviewer: Approve %s" % a), c("Reviewer: Changes"), c("Reviewer: Approve %s" % a)])
        self.assertIn("REFUSED: 3 reviewer rounds", back[1])        # re-approving after Changes is a round
        out = run([c("Reviewer: Approve %s" % a), c("Reviewer: Approve %s" % a, assoc="NONE", login="stranger"),
                   c("Reviewer: Approve %s" % ("c" * 40))])[1]
        self.assertIn("2 reviewer round(s)", out)                 # outsiders neither count nor seed a SHA
        mixed = run([c("Reviewer: Approve %s" % a), c("Reviewer: Approve %s\nReviewer: Changes" % a)])[1]
        self.assertIn("2 reviewer round(s)", mixed)

    def ci(self, comments, labels=()):
        """--pr N --status against a stand-in curl: returns (exit, output, statuses posted)."""
        d = tempfile.mkdtemp()
        with open(os.path.join(d, "comments.json"), "w") as f:
            json.dump(comments, f)
        with open(os.path.join(d, "pull.json"), "w") as f:
            json.dump({"head": {"sha": SHA}, "labels": [{"name": l} for l in labels]}, f)
        with open(os.path.join(d, "curl"), "w") as f:
            f.write('#!/usr/bin/env bash\nm=GET; d=""; u=""\nwhile [ $# -gt 0 ]; do case "$1" in -X) m=$2; shift;; '
                    '-d) d=$2; shift;; -H|--max-time) shift;; http*) u=$1;; esac; shift; done\ncase "$m $u" in\n'
                    '  "GET "*/pulls/7) cat "$FX/pull.json";;\n  "GET "*comments*page=1) cat "$FX/comments.json";;\n'
                    '  "GET "*comments*) echo "[]";;\n  "POST "*/statuses/*) echo "$u $d" >> "$FX/log"; echo "{}";;\n'
                    '  *) exit 22;;\nesac\n')
        os.chmod(os.path.join(d, "curl"), 0o755)
        env = dict(os.environ, PATH=d + ":" + os.environ["PATH"], FX=d, GH_TOKEN="x", REPO="o/r")
        r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "review-rounds.py"), "--pr", "7", "--status"],
                           capture_output=True, text=True, env=env)
        log = ""
        if os.path.exists(os.path.join(d, "log")):
            with open(os.path.join(d, "log")) as f:
                log = f.read()
        return r.returncode, r.stdout, log

    def test_ci_sets_the_status_on_the_head(self):
        rc, out, log = self.ci([R1, R2, R3])
        self.assertEqual(rc, 1, out)
        self.assertIn("/statuses/%s" % SHA, log)
        self.assertIn('"state": "failure"', log)
        self.assertIn('"context": "review-rounds"', log)
        rc, out, log = self.ci([R1, R2])
        self.assertEqual(rc, 0, out)
        self.assertIn('"state": "success"', log)

    def test_records_prs_are_exempt(self):
        rc, out, log = self.ci([R1, R2, R3, c("Reviewer: Approve x", cid=5)], labels=["records"])
        self.assertEqual(rc, 0, out)
        self.assertIn("records PR: exempt", out)
        self.assertIn('"state": "success"', log)

    def test_unreadable_comments_fail_closed(self):
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            f.write("{not json")
        r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "review-rounds.py"), "--comments", f.name],
                           capture_output=True, text=True)
        os.unlink(f.name)
        self.assertEqual(r.returncode, 2)
        self.assertIn("failing closed", r.stdout)


SHA3 = "aaaabbbbccccddddeeeeffff0000111122223333"
R4 = c("Reviewer: Approve %s" % SHA3, cid=4)                      # a fourth round, on yet another head


class FreshReviewer(unittest.TestCase):
    """Lead 17 (29 Nov): a fresh independent reviewer's decision, not a Lead allowance, lets round 3+ go on."""

    def test_four_rounds_refused_then_a_fresh_approve_passes(self):
        self.assertEqual(run([R1, R2, R3, R4])[0], 1)
        rc, out = run([R1, R2, R3, R4, c("Fresh reviewer: Approve %s\n\nWhole PR read." % SHA3, cid=5)])
        self.assertEqual(rc, 0, out)
        self.assertIn("1 reviewer round(s)", out)

    def test_the_refusal_names_the_fresh_reviewer_line(self):
        self.assertIn("Fresh reviewer: <verdict> <sha>", run([R1, R2, R3])[1])

    def test_a_fresh_reviewer_has_one_more_round_then_the_limit(self):
        f = c("**Fresh reviewer: Changes**\nImportant: x.", cid=5)
        self.assertEqual(run([R1, R2, R3, f, c("Reviewer: Approve %s" % SHA, cid=6)])[0], 0)
        self.assertEqual(run([R1, R2, R3, f, c("Reviewer: Approve %s" % SHA, cid=6), c("Reviewer: Changes", cid=7)])[0], 1)

    def test_ready_lines_repeating_the_fresh_approve_are_the_same_round(self):
        f = c("Fresh reviewer: Approve %s" % SHA3, cid=5)
        rc, out = run([R1, R2, R3, R4, f, c("Reviewer: Approve %s\nReady for Lead read %s" % (SHA3, SHA3), cid=6)])
        self.assertEqual(rc, 0, out)
        self.assertIn("1 reviewer round(s)", out)

    def test_a_fresh_line_without_write_access_or_from_a_bot_or_in_prose_is_not_seen(self):
        for f in (c("Fresh reviewer: Approve %s" % SHA3, assoc="CONTRIBUTOR", cid=5),
                  c("Fresh reviewer: Approve %s" % SHA3, login="github-actions[bot]", typ="Bot", cid=5),
                  c("A fresh reviewer: Approve %s would help." % SHA3, cid=5)):
            self.assertEqual(run([R1, R2, R3, R4, f])[0], 1, f["body"])


class FreshReviewerLimits(unittest.TestCase):
    """Fresh review of the fresh-reviewer path: no reset by quoting, none by stamping every round."""

    def test_a_quoted_fresh_line_in_a_reply_is_not_a_decision(self):
        quoted = c("> Fresh reviewer: Changes\nFixed in abc1234.", cid=8)
        rc, out = run([R1, R2, R3, c("Fresh reviewer: Changes", cid=5), c("Reviewer: Changes", cid=6), quoted, c("Reviewer: Changes", cid=9)])
        self.assertEqual(rc, 1, out)
        self.assertIn("3 reviewer rounds", out)

    def test_a_fresh_line_before_the_limit_is_an_ordinary_round(self):
        # two "Fresh reviewer:" lines before the limit are rounds 1 and 2 (no reset), so a third round is refused
        rc, out = run([c("Fresh reviewer: Changes", cid=1), c("Fresh reviewer: Changes", cid=2), c("Reviewer: Changes", cid=3)])
        self.assertEqual(rc, 1, out)
        self.assertIn("3 reviewer rounds", out)
    def test_a_second_fresh_reviewer_needs_the_first_ones_limit(self):
        f1, f2 = c("Fresh reviewer: Changes", cid=5), c("Fresh reviewer: Approve %s" % SHA3, cid=7)
        self.assertEqual(run([R1, R2, R3, f1, f2])[0], 0)                  # f2 is f1's second round: within the limit
        self.assertIn("2 reviewer round(s)", run([R1, R2, R3, f1, f2])[1])

    def test_a_lead_allowance_already_posted_still_applies_after_a_fresh_decision(self):
        allow = c("Lead allows round 3: one more look", cid=4)
        f = c("Fresh reviewer: Changes", cid=5)
        self.assertEqual(run([R1, R2, allow, R3, R4, f, c("Reviewer: Changes", cid=6), c("Reviewer: Changes", cid=7)])[0], 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
