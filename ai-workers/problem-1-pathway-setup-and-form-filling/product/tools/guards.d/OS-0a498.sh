# A498 (founder, 30 Nov 10:0x IST: "you are only reporting lab status, not product? include both and enforce it"; file
# named OS-0a498.sh: check-guards-d.sh reads only OS-<digits>…): product-progress.py prints the product line,
# lab-progress.py prints it first, stop-check.sh (8b) refuses a Lead report with the lab line and no product line. Each
# row switches one part off, so check-product-progress.sh must then fail.
TESTS="$TESTS check-product-progress.sh"   # A498: the product line in every Lead report
MUT="$MUT"'
A498 partial|product/tools/product-progress.py|s/        c\[st if st in c else .other.\] += 1/        c["other"] += 1/|check-product-progress.sh
A498 colour|product/tools/product-progress.py|s/            if c\[.Works.\] < prev_n + frac \* (n - prev_n):/            if False:/|check-product-progress.sh
A498 wire|product/tools/lab-progress.py|s/product-progress\.py/nothing.py/|check-product-progress.sh
A498 stop|product/tools/stop-check.sh|s/grep -q .lab: Built./grep -q NEVERMATCH/|check-product-progress.sh
'
