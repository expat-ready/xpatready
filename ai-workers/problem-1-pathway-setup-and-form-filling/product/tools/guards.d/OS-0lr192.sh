# LR-192 (file named OS-0lr192.sh: check-guards-d.sh reads only OS-<digits>…; Lead 16 on #4231, from #4203's review):
# held() counts every check a merge batch must pass (ci, and skeleton where it runs) and a cancelled one as failed;
# each row undoes one half, so check-queue-gate.sh must then fail.
MUT="$MUT"'
LR192 names|product/tools/queue-gate.sh|s/ and ((.name \/\/ "") . IN("ci", "skeleton"))/ and ((.name \/\/ "") == "ci")/|check-queue-gate.sh
LR192 cancel|product/tools/queue-gate.sh|s/ or .conclusion == "cancelled")\]/)]/|check-queue-gate.sh
LR192 passed|product/tools/queue-gate.sh|s/any(\$a\[\]; .name == "ci" and .conclusion == "success")/any($a[]; .conclusion == "success")/|check-queue-gate.sh'
