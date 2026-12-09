#!/bin/zsh
# Rebuild completion-register.md and .csv. Run from anywhere; reads origin/main and one GitHub API list.
set -euo pipefail
H=${0:A:h}; P=${H:h:h}; W=${TMPDIR:-/tmp}/cr-build; mkdir -p $W
cd $P
git log origin/main --merges --since=2026-10-25 --format='%H%x09%cs%x09%s%x09%b' | tr '\n' ' ' | sed 's/ \([0-9a-f]\{40\}\)\t/\n\1\t/g' > $W/merges.txt
if [[ ${CR_OFFLINE:-0} == 1 ]]; then cp $H/open-prs-2026-12-10-0503.txt $W/openprs.txt; else
  T=$(gh auth token); : > $W/openprs.txt
  for p in 1 2 3; do curl -s -H "Authorization: Bearer $T" "https://api.github.com/repos/expat-ready/xpatready/pulls?state=open&per_page=100&page=$p" \
    | python3 -I -c "import json,sys; [print(x['number'],x['draft'],x['head']['ref'],'|',x['title'][:150]) for x in json.load(sys.stdin)]" >> $W/openprs.txt; done; fi
cp $H/asks.tsv $H/decisions.tsv $H/method.md $H/norow.md $W/
python3 -I $H/build.py $W
python3 -I $H/write.py $W design "$(git rev-parse origin/main)" "$(TZ=Asia/Kolkata date '+%H:%M IST %-d %b %Y')"
