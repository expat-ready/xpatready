# Standing Minor lanes (P-1016, founder 13 Dec 21:5x IST)

Always 3 Minor batch lanes run: **screens**, **runtime**, **forms**. When one ends (PR merged, or stopped after 3 tries), the Founder desk starts the next one for that area at its next loop check. No new brief from the Lead is needed.

## Picking the next 8 (run from the repository root, on a fresh `origin/main`)

```
git fetch -q origin main && git show origin/main:ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/BUGS.md > "$TMPDIR/bugs.md"
python3 - "$TMPDIR/bugs.md" AREA <<'PY'
import sys, re
path, area = sys.argv[1], sys.argv[2]
picks = []
for l in open(path):
    if not l.startswith('| QA-') or 'Minor' not in l:
        continue
    cells = [c.strip() for c in l.split('|')[1:-1]]
    lane = next((c.split()[0].lower() for c in cells if c and c.split()[0].lower() in ('screens', 'runtime', 'forms')), None)
    if lane != area or re.search(r'#\d{3,}|Fixed|Fix merged|flak|retry', l, re.I):
        continue
    picks.append(int(re.match(r'QA-(\d+)', cells[0]).group(1)))
print(' '.join(f'QA-{n}' for n in sorted(picks)[:8]))
PY
```

Replace `AREA` with `screens`, `runtime` or `forms`. Skip any ID another open PR or a running lane already names (search open PR titles and bodies).

## Brief template (cloud, Opus 5.5 medium; one session)

"Minor batch, AREA: fix ID1, ID2, ID3, ID4, ID5, ID6, ID7, ID8 from qa/BUGS.md on origin/main. First re-check each on main: if one no longer happens, close it in BUGS.md with the proof instead of changing code. If one needs a founder product choice, leave it open with a 'Question for the tech lead'. Keep clear of files that open PRs and running lanes are changing (name them in the PR). Each fix gets a check that fails without it. Update each row's status. Done when the checks pass and the reviewer approves. One PR. Stop after 3 tries."

## Started 13 Dec (Lead 7 briefs)

* screens: QA-118, 123, 136, 140, 141, 142, 147, 158
* runtime: QA-91, 108, 112, 114, 115, 116, 117, 124
* forms: QA-104, 105, 106, 107, 109, 110, 111, 134
