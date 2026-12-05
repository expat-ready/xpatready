#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 12 (b); P-478, memory founder-wants-clickable-links): a
message to the founder names a pull request or issue as a full clickable link, never a bare "#4277" (the founder reads on a
phone and re-asked on 5, 11, 17 and 19 Nov). Reads one message on stdin; prints each bare number that has no full
https://github.com/<owner>/<repo>/(pull|issues)/<n> link in the same message, one per line, and exits 1; exits 0 when
every number has its link. Fenced code blocks and inline code are skipped (a command or a log line is not a reference).
stop-check.sh part (8) runs it on the Lead's last message.   Test: check-founder-link-check.sh. US$0, no network."""
import re, sys

text = sys.stdin.read()
text = re.sub(r"```.*?(```|\Z)", " ", text, flags=re.S)
text = re.sub(r"`[^`\n]*`", " ", text)
linked = set(re.findall(r"https://github\.com/[\w.-]+/[\w.-]+/(?:pull|issues)/(\d+)", text))
bare = []
for m in re.finditer(r"(?<![\w/&#])#(\d{3,6})\b", text):
    n = m.group(1)
    if n not in linked and n not in bare:
        bare.append(n)
for n in bare:
    print(n)
sys.exit(1 if bare else 0)
