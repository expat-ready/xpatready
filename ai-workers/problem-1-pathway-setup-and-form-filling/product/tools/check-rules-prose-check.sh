#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov row 84; P-611a): rules-prose-check.py fails a RULES.md row that is new against the base and
# names a bare "prose" enforcer; old rows and reasoned prose pass. Throwaway git copy, US$0, no network.
#   bash product/tools/check-rules-prose-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
C="$TOOLS/rules-prose-check.py"; REPO="$(cd "$TOOLS/../../../.." && pwd)"
T=$(mktemp -d "${TMPDIR:-/tmp}/rp.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "${T:?}"' EXIT
R="$T/r"; F="$R/$PRODREL/RULES.md"; mkdir -p "$(dirname "$F")"; git init -q "$R"
g() { git -C "$R" -c user.email=t@t -c user.name=t -c commit.gpgsign=false "$@"; }
printf '| ID | Rule | Enforced by | As of |\n|---|---|---|---|\n| P-1 | Old rule. | prose | 1 Nov |\n' > "$F"; g add -A; g commit -qm base
run() { g add -A; g commit -qm head --allow-empty; out=$(ROOT="$R" python3 -I "$C" --base HEAD^1 2>&1); r=$?; }
run; ok "an old bare-prose row is never judged" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-2 | A new rule. | prose | 29 Nov |' >> "$F"; run
ok "break it: a new row with a bare prose enforcer fails, naming the row, the rule and the fix" \
  "$([ $r = 1 ] && grep -q '^Rule P-611a: RULES.md row P-2 is new .*Fix: name the hook' <<<"$out" && echo 1)" "exit $r: $out"
sed -i 's/| P-2 | A new rule. | prose |/| P-2 | A new rule. | prose (taste: no code can judge it) |/' "$F"; run
ok "a new row with prose and its reason passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-3 | Another. | script: x.sh | 29 Nov |' >> "$F"; run
ok "a new row with a script enforcer passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-4 | Third. | Prose. | 29 Nov |' >> "$F"; run
ok "'Prose.' counts as bare prose too" "$([ $r = 1 ] && grep -q 'row P-4 is new' <<<"$out" && echo 1)" "exit $r: $out"
sed -i '/P-4/d' "$F"; mkdir -p "$R/$PRODREL/rules"; printf '| ID | Rule | Enforced by | As of |\n|---|---|---|---|\n| P-7 | Side rule. | prose | 2 Nov |\n' > "$R/$PRODREL/rules/tech-lead.md"; g add -A; g commit -qm side; run
ok "an old row in a rules/ side file is never judged" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-7 | Side rule. | prose | 2 Nov |' >> "$F"; sed -i '/P-7/d' "$R/$PRODREL/rules/tech-lead.md"; run
ok "a row moved from a rules/ side file into RULES.md is not new" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-8 | A new side rule. | prose | 29 Nov |' >> "$R/$PRODREL/rules/tech-lead.md"; run
ok "break it: a new bare-prose row written straight into a rules/ side file fails" "$([ $r = 1 ] && grep -q 'tech-lead.md row P-8 is new' <<<"$out" && echo 1)" "exit $r: $out"
sed -i '/P-8/d' "$R/$PRODREL/rules/tech-lead.md"
printf '| IDX-9 | P-850, P-851 stand in their DECISIONS rows. | prose | 29 Nov |\n| P-10 | Moved, word for word in `rules/tech-lead.md` › P-10 line. | prose | 29 Nov |\n' >> "$F"; run
ok "index rows and fold rows pointing to text kept elsewhere are not new rules" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '| P-11 | Empty reason. | prose () | 29 Nov |' >> "$F"; run
ok "'prose ()' with an empty reason fails" "$([ $r = 1 ] && grep -q 'row P-11 is new' <<<"$out" && echo 1)" "exit $r: $out"
sed -i '/P-11/d' "$F"; echo '|  P-12  | Padded. |  prose  | 29 Nov |' >> "$F"; run
ok "a row with padded cells is read as check-docs reads it" "$([ $r = 1 ] && grep -q 'row P-12 is new' <<<"$out" && echo 1)" "exit $r: $out"
sed -i '/P-12/d' "$F"; g add -A; g commit -qm clean
g mv "$PRODREL/RULES.md" "$PRODREL/RULES-old.md"; g commit -qm moved; cp "$R/$PRODREL/RULES-old.md" "$F"; g add -A; g commit -qm back
out=$(ROOT="$R" python3 -I "$C" --base HEAD^1 2>&1); r=$?
ok "a base with no RULES.md fails closed, exit 2 (never every old row judged as new)" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
out=$(ROOT="$R" python3 -I "$C" --base no-such-ref 2>&1); r=$?
ok "a base that cannot be read fails closed, exit 2" "$([ $r = 2 ] && grep -q 'fails closed' <<<"$out" && echo 1)" "exit $r: $out"
out=$(ROOT="$T/none" python3 -I "$C" --base HEAD 2>&1); r=$?
ok "no RULES.md fails closed, exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
ok "pr-rules runs rules-prose-check.py on every PR, records too" \
  "$(f="$REPO/.github/workflows/pr-rules.yml"; grep -qF 'run: python3 -I "$T/rules-prose-check.py" --base HEAD^1' "$f" && ! grep -B2 -F 'rules-prose-check.py"' "$f" | grep -q "records != 'yes'" && echo 1)"
finish
