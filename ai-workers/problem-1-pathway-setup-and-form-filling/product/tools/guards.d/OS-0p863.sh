# P-863 (founder A461, 29 Nov; file named OS-0p863.sh: check-guards-d.sh reads only OS-<digits>...): product first, enforced.
# (1) the planted merge order and (3) the brake condition in .mergify.yml are proved by check-queue-rules.py's own
# mutations (run by check-mergify-scopes.sh); no row here edits .mergify.yml, as check-guards.sh's copy lacks .claude/rules
# and every such row "fails" for that reason alone (review round 1). (2) the lab cap: lab-cap.py in lane-preflight.sh
# --hook; (3) the brake's measure and status: product-brake.py.
TESTS="$TESTS check-lab-cap.sh check-product-brake.sh"   # P-863: the lab cap and the product brake
MUT="$MUT"'
P863 cap|product/tools/lab-cap.py|s/    if len(run) >= cap:/    if False:/|check-lab-cap.sh
P863 closed|product/tools/lab-cap.py|s/        return 2$/        return 0/|check-lab-cap.sh
P863 hook|product/tools/lane-preflight.sh|s/python3 -I "\$DIR\/lab-cap.py" 2>&1)/python3 -I \/dev\/null 2>\&1)/|check-lab-cap.sh
P863 tooling|product/tools/lab-cap.py|s/    if re.match(r"none\\s\*\\(tooling\\)", item, re.I):/    if False:/|check-lab-cap.sh
P863 anylr|product/tools/lab-cap.py|s/    return bool(LR.search(CITED.sub(" ", brief))) and not/    return False and not/|check-lab-cap.sh
P863 stale|product/tools/lab-cap.py|s/if (at - t).total_seconds() > hours \* 3600:/if False:/|check-lab-cap.sh
P863 sibling|product/tools/lab-cap.py|s/named.get(lane_of(p), lane_of(p))/lane_of(p)/|check-lab-cap.sh
P863 prefix|product/tools/lab-cap.py|s/return LANE.match(ref).group(1) if LANE.match(ref) else/return ref if LANE.match(ref) else/|check-lab-cap.sh
P863 register|product/tools/lab-cap.py|s/ or re.match(r"lab register", title, re.I)//|check-lab-cap.sh
P863 starts|product/tools/lab-cap.py|s/out\[f"started {t.isoformat()}"\] = \["no PR yet"\]/pass/|check-lab-cap.sh
P863 record|product/tools/lane-preflight.sh|s/python3 -I "\$DIR\/lab-cap.py" record/true/|check-lab-cap.sh
P863 limit|product/tools/product-brake.py|s/    on = med > limit and bool(wait)/    on = False/|check-product-brake.sh
P863 waiting|product/tools/product-brake.py|s/    on = med > limit and bool(wait)/    on = med > limit/|check-product-brake.sh
P863 labtitle|product/tools/product-brake.py|s/            or LAB_TITLE.search(p.get("title") or "")):/            or False):/|check-product-brake.sh
P863 pipeonly|product/tools/product-brake.py|s/    return not files or any(pipe.match(f) for f in files)/    return True/|check-product-brake.sh
P863 lastn|product/tools/product-brake.py|s/        if len(merged) >= n:/        if False:/|check-product-brake.sh
P863 order|product/tools/product-brake.py|s/key=lambda p: p\["merged_at"\], reverse=True/key=lambda p: p["merged_at"]/|check-product-brake.sh
P863 first|product/tools/product-brake.py|s/return min(e\["created_at"\] for e in ev)/return max(e["created_at"] for e in ev)/|check-product-brake.sh
P863 paging|product/tools/product-brake.py|s/        if len(got) < 100:/        if True:/|check-product-brake.sh
P863 skipprod|product/tools/product-brake.py|s/        if p.get("product"):/        if False:/|check-product-brake.sh
P863 failclosed|product/tools/product-brake.py|s/LABEL for l in p.get("labels", \[\]))\], "failure",/LABEL for l in p.get("labels", []))], "success",/|check-product-brake.sh
P863 status|product/tools/product-brake.py|s/"failure" if on else "success"/"success"/|check-product-brake.sh
P863 postexit|product/tools/product-brake.py|s/    if status and post(waiting/    if status and 0 * post(waiting/|check-product-brake.sh
P863 r1item|product/tools/lab-cap.py|s/    if re.match(r"R1\\.\\d+", item):/    if False:/|check-lab-cap.sh
P863 takeup|product/tools/lab-cap.py|s/            if took is not None:/            if False:/|check-lab-cap.sh
P863 cited|product/tools/lab-cap.py|s/LR.search(CITED.sub(" ", brief))/LR.search(brief)/|check-lab-cap.sh
P863 wipcap|product/tools/lab-cap.py|s/    if len(open_wip) >= wcap:/    if False:/|check-lab-cap.sh
P863 wiplead|product/tools/lab-cap.py|s/re.match(r"none\\s\*\\((lead)\\)", m.group(1)/re.match(r"never-here", m.group(1)/|check-lab-cap.sh
P863 wipdraft|product/tools/lab-cap.py|s/        if not isinstance(p, dict) or p.get("draft"):/        if not isinstance(p, dict):/|check-lab-cap.sh
P863 wipclaude|product/tools/lab-cap.py|s/if (not ref.startswith("claude\/") or/if (False or/|check-lab-cap.sh
P863 wipbot|product/tools/lab-cap.py|s/ or user.get("type") == "Bot" or (user.get("login") or "").endswith("\[bot\]")//|check-lab-cap.sh
P863 wipwindow|product/tools/lab-cap.py|s/        if (at - t).total_seconds() <= hours \* 3600:/        if True:/|check-lab-cap.sh
P863 wipprod|product/tools/lab-cap.py|s/ or LAB.search(p.get("title") or "") or user/ or user/|check-lab-cap.sh
P863 wiprec|product/tools/lab-cap.py|s/                or any(l.get("name") == "records" for l in p.get("labels") or \[\])):/                or False):/|check-lab-cap.sh
P863 wiprep|product/tools/lab-cap.py|s/        if n >= wcap:/        if False:/|check-lab-cap.sh
P863 wipwatch|product/tools/lead-watch.sh|s/^wipl=\$(python3 -I "\$TOOLS\/lab-cap.py" wip/wipl=$(true "$TOOLS\/lab-cap.py" wip/|check-lab-cap.sh
P863 draft|product/tools/product-brake.py|s/ and not p.get("draft")\]/]/|check-product-brake.sh'
