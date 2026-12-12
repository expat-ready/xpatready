#!/usr/bin/env bash
# ENF-C13-AUTHOR (12 Dec): after-read-owed.sh's read rule and LEAD_LOGINS read, and queue-blocked.py's lead_logins(),
# on fake GitHub answers (a fake curl first on PATH; QB_GH for queue-blocked.py; no network, US$0).
#   a read by a LEAD_LOGINS login who is the PR's author clears the money PR (the one account all reads come from);
#   the same line by a writer not listed (author or not) stays owed; LEAD_LOGINS empty: the author's read stays owed,
#   another writer's clears; LEAD_LOGINS unset: read from the repository variable, else (404) the organization
#   variable the repository sees, absent -> empty, any other answer -> exit 2 (unreadable);
#   queue-blocked.py lead_logins(): repository variable, else (404) organization-variables, 404 on both "", 403 None.
# Usage: bash product/tools/check-after-read-owed.sh
set -u
T="$(cd "$(dirname "$0")" && pwd)"; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; pass=0; fail=0
ok() { if [ "$2" = 1 ]; then echo "PASS  $1"; pass=$((pass + 1)); else echo "FAIL  $1"; printf '%s\n' "$3" | sed 's/^/      /'; fail=$((fail + 1)); fi; }
mkdir -p "$W/bin"
cat > "$W/bin/curl" <<'C'
#!/usr/bin/env bash
# fake curl: the URL's path picks $FX/<name>; a missing file is a 404; -o/-w write the body and print the status
out=""; w=""; url=""
while [ $# -gt 0 ]; do case "$1" in -o) out=$2; shift;; -w) w=$2; shift;; -H) shift;; -*) ;; *) url=$1;; esac; shift; done
case "$url" in
  *labels=after-read%3A%20money*) f=money;; *labels=after-read%3A%20other*) f=other;;
  */pulls/1) f=pr;; */issues/1/comments*) f=comments;;
  */actions/variables/LEAD_LOGINS) f=repovar;; */actions/organization-variables*page=2) f=orgvars2;;
  */actions/organization-variables*per_page=30\&page=1) f=orgvars;; *) f=none;;
esac
echo "$url" >> "$FX/log"
# GitHub answers a page past the end with 200 and an empty list, never 404 (review round 1, Important 1)
[ "$f" = none ] && [ -f "$FX/orgvars" ] && [[ "$url" == */actions/organization-variables*page=* ]] && f=orgempty
code=404; [ -f "$FX/$f" ] && code=$(cat "$FX/$f.code" 2>/dev/null || echo 200)
if [ -n "$w" ]; then [ -f "$FX/$f" ] && cat "$FX/$f" > "$out" || echo '{"message":"Not Found"}' > "$out"; echo "$code"; exit 0; fi
[ "$code" = 200 ] || { echo '{"message":"Not Found"}'; exit 22; }
cat "$FX/$f"
C
chmod +x "$W/bin/curl"
H=1111111111111111111111111111111111111111
echo '{"total_count":0,"variables":[]}' > "$W/orgempty"; echo '[{"number":1,"pull_request":{}}]' > "$W/money"; echo '[]' > "$W/other"
echo "{\"number\":1,\"state\":\"closed\",\"head\":{\"sha\":\"$H\"},\"merged_at\":\"2026-12-12T08:00:00Z\",\"user\":{\"login\":\"Founder\"}}" > "$W/pr"
cm() { echo "[{\"author_association\":\"OWNER\",\"user\":{\"login\":\"$1\"},\"created_at\":\"2026-12-12T09:00:00Z\",\"updated_at\":\"2026-12-12T09:00:00Z\",\"body\":\"Lead read the diff: $H\"}]" > "$W/comments"; }
aro() { env "$@" PATH="$W/bin:$PATH" FX="$W" GH_TOKEN=t REPO=o/r NOW=2026-12-12T12:00:00Z bash "$T/after-read-owed.sh" 2>&1; echo "exit $?"; }
cleared() { grep -qx 'exit 0' <<<"$1" && ! grep -q '^OWED' <<<"$1" && echo 1; }
owed() { grep -qx 'exit 1' <<<"$1" && grep -q '^OWED money #1 merged .* min overdue' <<<"$1" && echo 1; }
cm founder; o=$(aro LEAD_LOGINS="founder"); ok "pass: a read by the LEAD_LOGINS login who is the PR's author clears it" "$(cleared "$o")" "$o"
o=$(aro LEAD_LOGINS="lead-bot, founder"); ok "pass: the author listed among several (comma list, case) clears it" "$(cleared "$o")" "$o"
o=$(aro LEAD_LOGINS="lead-bot"); ok "fail: the same line by an author not listed stays owed" "$(owed "$o")" "$o"
o=$(aro LEAD_LOGINS="found"); ok "fail: a listed login that is only part of the author's login does not count" "$(owed "$o")" "$o"
cm builder; o=$(aro LEAD_LOGINS="founder"); ok "fail: a writer not listed (not the author) stays owed" "$(owed "$o")" "$o"
cm founder; o=$(aro LEAD_LOGINS=""); ok "fail: LEAD_LOGINS empty, the author's own read stays owed (today's rule)" "$(owed "$o")" "$o"
cm builder; o=$(aro LEAD_LOGINS=""); ok "pass: LEAD_LOGINS empty, another writer's read clears it" "$(cleared "$o")" "$o"
cm founder; echo "[{\"author_association\":\"OWNER\",\"user\":{\"login\":\"founder\"},\"created_at\":\"2026-12-12T09:00:00Z\",\"updated_at\":\"2026-12-12T09:05:00Z\",\"body\":\"Lead read the diff: $H\"}]" > "$W/comments"
o=$(aro LEAD_LOGINS="founder"); ok "fail: an edited read by a listed author stays owed" "$(owed "$o")" "$o"
cm founder
echo '{"name":"LEAD_LOGINS","value":"founder"}' > "$W/repovar"
o=$(aro -u LEAD_LOGINS); ok "pass: LEAD_LOGINS unset in the shell, read from the repository variable" "$(cleared "$o")" "$o"
rm "$W/repovar"; echo '{"total_count":2,"variables":[{"name":"OTHER","value":"x"},{"name":"LEAD_LOGINS","value":"founder"}]}' > "$W/orgvars"
o=$(aro -u LEAD_LOGINS); ok "pass: repository variable 404, the organization variable is read" "$(cleared "$o")" "$o"
v30=$(for i in $(seq 1 30); do printf '{"name":"V%s","value":"founder"},' "$i"; done | sed 's/,$//')
echo "{\"total_count\":31,\"variables\":[$v30]}" > "$W/orgvars"; echo '{"total_count":31,"variables":[{"name":"LEAD_LOGINS","value":"founder"}]}' > "$W/orgvars2"
o=$(aro -u LEAD_LOGINS); ok "pass: LEAD_LOGINS on the organization list's second page (30 a page) is read" "$(cleared "$o")" "$o"
rm "$W/orgvars2"; echo '{"total_count":1,"variables":[{"name":"OTHER","value":"founder"}]}' > "$W/orgvars"
rm -f "$W/log"; o=$(aro -u LEAD_LOGINS); ok "fail: absent from both, empty: the author's read stays owed" "$(owed "$o")" "$o"
ok "a short first page (1 of 30) ends the read: page 2 is never asked for" "$(grep -q 'organization-variables?per_page=30&page=1' "$W/log" && ! grep -q '&page=2' "$W/log" && echo 1)" "$(cat "$W/log")"
echo "{\"total_count\":30,\"variables\":[$v30]}" > "$W/orgvars"; rm -f "$W/log"
o=$(aro -u LEAD_LOGINS); ok "fail: a full first page and an empty second (GitHub's 200, no 404): empty, the author's read stays owed" "$(owed "$o" >/dev/null && grep -q '&page=2' "$W/log" && ! grep -q '&page=3' "$W/log" && echo 1)" "$o"
rm "$W/orgvars"; o=$(aro -u LEAD_LOGINS); ok "fail: 404 on both the repository variable and the organization list: empty, the author's read stays owed" "$(owed "$o")" "$o"
echo '{"total_count":1,"variables":[{"name":"OTHER","value":"founder"}]}' > "$W/orgvars"
echo '{"message":"forbidden"}' > "$W/orgvars"; echo 403 > "$W/orgvars.code"
o=$(aro -u LEAD_LOGINS); ok "fail: organization variables 403 -> exit 2, unreadable (never a silent empty)" "$(grep -qx 'exit 2' <<<"$o" && grep -q 'LEAD_LOGINS unreadable (organization variables: HTTP 403)' <<<"$o" && echo 1)" "$o"
rm -f "$W/orgvars" "$W/orgvars.code"; echo '{}' > "$W/repovar"; echo 403 > "$W/repovar.code"
o=$(aro -u LEAD_LOGINS); ok "fail: repository variable 403 -> exit 2, unreadable" "$(grep -qx 'exit 2' <<<"$o" && grep -q 'LEAD_LOGINS unreadable (HTTP 403)' <<<"$o" && echo 1)" "$o"
rm -f "$W/repovar" "$W/repovar.code"

# queue-blocked.py lead_logins(), loaded by path, with a fake gh (QB_GH) that runs the script's own jq query on $FX files
rm -f "$W"/q*; echo '{"total_count":0,"variables":[]}' > "$W/qempty"
cat > "$W/gh" <<'G'
#!/usr/bin/env bash
case "$2" in
  */actions/variables/LEAD_LOGINS) f=qrepo;; */actions/organization-variables?per_page=30\&page=*) f=qorg${2##*page=};;
  *) echo "gh: unexpected $2" >&2; exit 1;;
esac
echo "$2" >> "$FX/qlog"
[ ! -f "$FX/$f" ] && [ -f "$FX/qorg1" ] && [ "${f#qorg}" != "$f" ] && f=qempty   # past the end: 200, an empty list
[ -f "$FX/$f" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
[ -f "$FX/$f.code" ] && { echo "gh: Forbidden (HTTP $(cat "$FX/$f.code"))" >&2; exit 1; }
[ "$3" = -q ] && jq -r "$4" "$FX/$f"
G
chmod +x "$W/gh"
ql() { env -u QB_LEAD_LOGINS QB_GH="$W/gh" FX="$W" python3 -I -c '
import importlib.util, sys
s = importlib.util.spec_from_file_location("qb", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
v = m.lead_logins("o/r"); print("LL=%r" % (v if v is None else v.strip()))' "$T/queue-blocked.py" 2>&1; }
echo '{"name":"LEAD_LOGINS","value":"founder"}' > "$W/qrepo"
o=$(ql); ok "pass: queue-blocked.py reads the repository variable" "$(grep -qx "LL='founder'" <<<"$o" && echo 1)" "$o"
rm "$W/qrepo"; echo '{"total_count":2,"variables":[{"name":"OTHER","value":"x"},{"name":"LEAD_LOGINS","value":"founder"}]}' > "$W/qorg1"
o=$(ql); ok "pass: queue-blocked.py, repository 404, reads the organization variable (no 'unreadable')" "$(grep -qx "LL='founder'" <<<"$o" && ! grep -q unreadable <<<"$o" && echo 1)" "$o"
echo "{\"total_count\":31,\"variables\":[$v30]}" > "$W/qorg1"; echo '{"total_count":31,"variables":[{"name":"LEAD_LOGINS","value":"lead-a lead-b"}]}' > "$W/qorg2"
o=$(ql); ok "pass: queue-blocked.py, LEAD_LOGINS on the organization list's second page is read" "$(grep -qx "LL='lead-a lead-b'" <<<"$o" && echo 1)" "$o"
rm "$W/qorg2"; echo '{"total_count":1,"variables":[{"name":"OTHER","value":"founder"}]}' > "$W/qorg1"
rm -f "$W/qlog"; o=$(ql); ok "pass: queue-blocked.py, absent from the organization list too: empty (unset)" "$(grep -qx "LL=''" <<<"$o" && echo 1)" "$o"
ok "queue-blocked.py: a short first page ends the read, page 2 is never asked for" "$(grep -q '&page=1' "$W/qlog" && ! grep -q '&page=2' "$W/qlog" && echo 1)" "$(cat "$W/qlog")"
echo "{\"total_count\":30,\"variables\":[$v30]}" > "$W/qorg1"; rm -f "$W/qlog"
o=$(ql); ok "pass: queue-blocked.py, a full first page and an empty second (200): empty, no warn" "$(grep -qx "LL=''" <<<"$o" && ! grep -q unreadable <<<"$o" && grep -q '&page=2' "$W/qlog" && ! grep -q '&page=3' "$W/qlog" && echo 1)" "$o"
echo '{"total_count":1,"variables":[{"name":"OTHER","value":"founder"}]}' > "$W/qorg1"
rm "$W/qorg1"; o=$(ql); ok "pass: queue-blocked.py, 404 on both: empty (unset)" "$(grep -qx "LL=''" <<<"$o" && echo 1)" "$o"
echo '{}' > "$W/qorg1"; echo 403 > "$W/qorg1.code"
o=$(ql); ok "fail: queue-blocked.py, organization variables 403: None and the unreadable warn line" "$(grep -qx "LL=None" <<<"$o" && grep -q 'LEAD_LOGINS unreadable' <<<"$o" && echo 1)" "$o"
rm -f "$W"/qorg1*; echo '{}' > "$W/qrepo"; echo 403 > "$W/qrepo.code"
o=$(ql); ok "fail: queue-blocked.py, repository variable 403: None (no merge offered)" "$(grep -qx "LL=None" <<<"$o" && echo 1)" "$o"
o=$(env QB_LEAD_LOGINS=stand-in QB_GH=/bin/false python3 -I -c '
import importlib.util, sys
s = importlib.util.spec_from_file_location("qb", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
print("LL=%r" % m.lead_logins("o/r"))' "$T/queue-blocked.py" 2>&1)
ok "pass: QB_LEAD_LOGINS stand-in wins, no GitHub call" "$(grep -qx "LL='stand-in'" <<<"$o" && echo 1)" "$o"
echo "check-after-read-owed: $pass passed, $fail failed"; [ "$fail" -eq 0 ]
