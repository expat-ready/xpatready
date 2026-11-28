# LR-181 follow-up (lab register; lane automation-measures-2, 28 Nov): edit-lint-timing.py times the edit-time hook
# (edit-lint.sh) on every file it lints. "t" for timing, beside #4158's OS-0lr181e.sh. Each row breaks one rule, so
# check-edit-lint-timing.sh must then fail.
TESTS="$TESTS check-edit-lint-timing.sh"   # LR-181: the edit-lint timing tool
MUT="$MUT"'
LR181t refuse|product/tools/edit-lint-timing.py|s/^        if not os.path.isfile(need) or .*$/        if False:/|check-edit-lint-timing.sh
LR181t skipdirs|product/tools/edit-lint-timing.py|s/^SKIP_DIRS = .*$/SKIP_DIRS = set()/|check-edit-lint-timing.sh
LR181t evidence|product/tools/edit-lint-timing.py|s/ and not (rel_root == "." and d == "evidence")//|check-edit-lint-timing.sh
LR181t dts|product/tools/edit-lint-timing.py|s/ and not name.endswith(".d.ts")//|check-edit-lint-timing.sh
LR181t order|product/tools/edit-lint-timing.py|s/key=lambda f: (-f\[0\], f\[1\])/key=lambda f: (f[0], f[1])/|check-edit-lint-timing.sh
LR181t bar|product/tools/edit-lint-timing.py|s/worst_t < bar else/worst_t < bar * 100 else/|check-edit-lint-timing.sh
LR181t limit|product/tools/edit-lint-timing.py|s/source_files()\[:limit\]/source_files()/|check-edit-lint-timing.sh
LR181t probe|product/tools/edit-lint-timing.py|s/^    if probe.returncode not in (0, 1):$/    if False:/|check-edit-lint-timing.sh
LR181t exec|product/tools/edit-lint-timing.py|s/ or (need == eslint and not os.access(eslint, os.X_OK))//|check-edit-lint-timing.sh
LR181t empty|product/tools/edit-lint-timing.py|s/(limit is not None and limit < 1) or //|check-edit-lint-timing.sh
LR181t probecap|product/tools/edit-lint-timing.py|s/, timeout=PROBE_S)/)/|check-edit-lint-timing.sh
LR181t oserror|product/tools/edit-lint-timing.py|s/^    except OSError as err:$/    except ValueError as err:/|check-edit-lint-timing.sh'
