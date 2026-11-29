# P-863 (founder A461, 29 Nov; file named OS-0p863.sh: check-guards-d.sh reads only OS-<digits>...): product first, enforced.
# (1) the planted merge order and (3) the brake condition are in check-queue-rules.py (run by check-mergify-scopes.sh);
# (2) the lab cap: lab-cap.py in lane-preflight.sh --hook; (3) the brake's measure and status: product-brake.py.
TESTS="$TESTS check-lab-cap.sh check-product-brake.sh"   # P-863: the lab cap and the product brake
MUT="$MUT"'
P863 cap|product/tools/lab-cap.py|s/    if len(run) >= cap:/    if False:/|check-lab-cap.sh
P863 closed|product/tools/lab-cap.py|s/        return 2$/        return 0/|check-lab-cap.sh
P863 hook|product/tools/lane-preflight.sh|s/python3 -I "\$DIR\/lab-cap.py"/python3 -I \/dev\/null/|check-lab-cap.sh
P863 tooling|product/tools/lab-cap.py|s/none\\s\*\\(tooling\\)/none-never/|check-lab-cap.sh
P863 stale|product/tools/lab-cap.py|s/if (now - t).total_seconds() > hours \* 3600:/if False:/|check-lab-cap.sh
P863 session|product/tools/lab-cap.py|s/key = s.group(1) if s else/key = str(p.get("number")) if s else/|check-lab-cap.sh
P863 limit|product/tools/product-brake.py|s/    on = med > limit/    on = False/|check-product-brake.sh
P863 labtitle|product/tools/product-brake.py|s/ or LAB_TITLE.search(p.get("title") or ""))/)/|check-product-brake.sh
P863 pipeonly|product/tools/product-brake.py|s/if p.get("files") and all(pipe.match(f) is None for f in p\["files"\]):/if False:/|check-product-brake.sh
P863 lastn|product/tools/product-brake.py|s/return merged\[:n\], labelled()/return merged, labelled()/|check-product-brake.sh
P863 failclosed|product/tools/product-brake.py|s/post(labelled(), "failure"/post(labelled(), "success"/|check-product-brake.sh
P863 status|product/tools/product-brake.py|s/"failure" if on else "success"/"success"/|check-product-brake.sh
P863 brake|../../.mergify.yml|/^          - check-success = product-brake$/d|check-mergify-scopes.sh'
