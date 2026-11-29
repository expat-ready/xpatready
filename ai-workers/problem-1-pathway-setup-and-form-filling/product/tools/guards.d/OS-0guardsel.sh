# Lead 16 (29 Nov, P-863): guards-select.py runs only the guard rows a PR's files can affect, fails closed, and deals the
# parts by measured time; each row switches one part of it off, so check-guards-select.sh must then fail.
TESTS="$TESTS check-guards-select.sh"
MUT="$MUT"'
GSEL map|product/tools/guards-select.py|s/if len(c) == 2 and not line.startswith("#"):/if False:/|check-guards-select.sh
GSEL reads|product/tools/guards-select.py|s/ts = {t for t in alltests if p in files\[t\] or d in files\[t\]}/ts = {t for t in alltests if d in files[t]}/|check-guards-select.sh
GSEL unmapped|product/tools/guards-select.py|s/return "all", "unmapped/return "selected", "unmapped/|check-guards-select.sh
GSEL runner|product/tools/guards-select.py|s/^    if hit:/    if False:/|check-guards-select.sh
GSEL newtest|product/tools/guards-select.py|s/ or r\["t"\] in new or / or /|check-guards-select.sh
GSEL newname|product/tools/guards-select.py|s/^        ts .= {t for t in new if names(TREL + t, base)}$/        pass/|check-guards-select.sh
GSEL strace|product/tools/guards-select.py|s/if not shutil.which("strace"):/if False:/|check-guards-select.sh
GSEL stale|product/tools/guards-select.py|s/return 1 if miss else 0/return 0/|check-guards-select.sh
GSEL deal|product/tools/guards-select.py|s/i = min(range(n), key=lambda j: (load\[j\], j))/i = 0/|check-guards-select.sh
GSEL paths|product/tools/guards-select.py|s/mine = \[(s, p) for s, p in changed if on_paths(p, pats)\]/mine = changed/|check-guards-select.sh
GSEL wire|../../.github/workflows/guards.yml|s/fromJSON(needs.plan.outputs.parts)/fromJSON(.[1, 2].)/|check-guard-parts.sh
GSEL merge|product/tools/guards-select.py|s/"rev-parse", "-q", "--verify", "HEAD^2"/"rev-parse", "-q", "--verify", "HEAD"/|check-guards-select.sh
GSEL index|product/tools/guards-select.py|s/if INDEX in files\[t\] or any(names/if any(names/|check-guards-select.sh
GSEL indexread|product/tools/guards-select.py|s/^            seen.add(INDEX)   # git/            pass   # git/|check-guards-select.sh
GSEL stalewire|product/tools/check-guards.sh|s/then bad=1; echo "FAIL  \$t opened files/then echo "FAIL  $t opened files/|check-guards-select.sh
GSEL srcs|product/tools/check-guards.sh|s/sed "s#.\*#\$gd#"/sed "s#.*#OS-none.sh#"/|check-guards-select.sh
GSEL shellrunner|../../.github/workflows/guards.yml|s/"\$RUNNER_TEMP\/changed"; then sel=; fi/"$RUNNER_TEMP\/changed"; then :; fi/|check-guard-parts.sh
GSEL shellstrace|../../.github/workflows/guards.yml|s/command -v strace > \/dev\/null .. sel=/command -v strace > \/dev\/null/|check-guard-parts.sh
GSEL zero|product/tools/guards-select.py|s/ if items else 0   # nothing selected: no part/ if items else 1/|check-guards-select.sh
GSEL floor|product/tools/guards-select.py|s/n = max(1, min(MAX_PARTS, math.ceil(total . (TARGET_MIN \* 60)))) if items/n = min(MAX_PARTS, math.ceil(total * 0)) if items/|check-guards-select.sh
GSEL nightly|../../.github/workflows/guards.yml|s/\[ "\$GITHUB_EVENT_NAME" = pull_request \] .. sel=/true/|check-guard-parts.sh
GSEL noparts|../../.github/workflows/guards.yml|s/\[ "\$N" = 0 \] .. \[ "\$PARTS" = skipped \]/[ "$N" = x ]/|check-guard-parts.sh
GSEL pyc|product/tools/guards-select.py|s/            rel = os.sep.join(parts\[:-2\] + \[m.group(1) + ".py"\])/            continue/|check-guards-select.sh
GSEL dirread|product/tools/guards-select.py|s/if p in files\[t\] or d in files\[t\]}   # a listed folder/if p in files[t]}   # a listed folder/|check-guards-select.sh
GSEL dirstale|product/tools/guards-select.py|s/            and os.path.dirname(l.split(".t")\[1\]) + "\/" not in mp\[test\]\]/            and True]/|check-guards-select.sh'
