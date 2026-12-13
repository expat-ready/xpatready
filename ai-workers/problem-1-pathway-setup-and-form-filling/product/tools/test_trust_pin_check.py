#!/usr/bin/env python3
"""IR8-PIN-CHECK's test: trust-pin-check.py on main's files, on scratch copies (mutation: R1.4 moved to Partial; a pinned
row missing from qa's list; no PINNED), and check-docs.sh's WARN line on a mismatch with its exit unchanged. US$0.
  python3 -I product/tools/test_trust_pin_check.py
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

TOOLS = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(TOOLS, "trust-pin-check.py")
CAPS = os.path.join(os.path.dirname(TOOLS), "qa", "CAPABILITIES.md")
TEST = os.path.join(os.path.dirname(os.path.dirname(TOOLS)), "prototype", "studio", "tests", "check_ir8_trust_claims.ts")


def run(*args, env=None):
    e = {k: v for k, v in os.environ.items() if not k.startswith("TRUST_PIN_")}
    e.update(env or {})
    return subprocess.run(list(args), capture_output=True, text=True, env=e)


class TrustPinCheck(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="trust-pin-")
        self.addCleanup(shutil.rmtree, self.tmp)

    def scratch_caps(self, edit):
        with open(CAPS, encoding="utf-8") as f:
            text = f.read()
        new = edit(text)
        self.assertNotEqual(new, text, "the scratch edit changed nothing")
        path = os.path.join(self.tmp, "CAPABILITIES.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write(new)
        return path

    def test_main_agrees(self):
        r = run(sys.executable, "-I", TOOL)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("pinned rows agree", r.stdout)

    def test_mutation_r14_partial_names_r14(self):
        caps = self.scratch_caps(lambda t: re.sub(r"^(\| R1\.4 \|[^|]*\|[^|]*\|) Works \|", r"\1 Partial |", t, count=1, flags=re.M))
        r = run(sys.executable, "-I", TOOL, "--caps", caps)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertEqual(r.stdout.strip().splitlines(),
                         [l for l in r.stdout.strip().splitlines() if l.startswith("TRUST PIN: R1.4 ")])
        self.assertIn("pinned Works", r.stdout)
        self.assertIn("qa says Partial", r.stdout)

    def test_pinned_row_missing_from_qa(self):
        caps = self.scratch_caps(lambda t: re.sub(r"^\| R1\.88 \|.*\n", "", t, count=1, flags=re.M))
        r = run(sys.executable, "-I", TOOL, "--caps", caps)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("TRUST PIN: R1.88 is pinned Works", r.stdout)
        self.assertIn("not a row", r.stdout)

    def test_no_pinned_is_broken_not_ok(self):
        path = os.path.join(self.tmp, "check.ts")
        with open(path, "w", encoding="utf-8") as f:
            f.write("const OTHER = {};\n")
        r = run(sys.executable, "-I", TOOL, "--test", path)
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)

    def test_check_docs_warns_and_keeps_its_exit(self):
        docs = os.path.join(TOOLS, "check-docs.sh")
        base = run("bash", docs)
        self.assertNotIn("trust pin", base.stdout + base.stderr)
        caps = self.scratch_caps(lambda t: re.sub(r"^(\| R1\.4 \|[^|]*\|[^|]*\|) Works \|", r"\1 Partial |", t, count=1, flags=re.M))
        r = run("bash", docs, env={"TRUST_PIN_CAPS": caps})
        self.assertIn("WARN  trust pin: R1.4 is pinned Works", r.stdout)
        self.assertEqual(r.returncode, base.returncode, r.stdout[-2000:])


if __name__ == "__main__":
    unittest.main(verbosity=2)
