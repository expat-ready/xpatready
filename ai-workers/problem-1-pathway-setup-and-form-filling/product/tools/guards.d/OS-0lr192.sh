# LR-192 (file named OS-0lr192.sh: check-guards-d.sh reads only OS-<digits>…; Lead 16 on #4231, from #4203's review):
# held() counts every check a merge batch must pass (ci, skeleton, xfa-engine, guards) and a cancelled one as failed;
# each row undoes one half, so check-queue-gate.sh must then fail.
MUT="$MUT"'
LR192 names|product/tools/queue-gate.sh|s/ and ((.name \/\/ "") | IN("ci", "skeleton", "xfa-engine", "guards"))/ and ((.name \/\/ "") == "ci")/|check-queue-gate.sh
LR192 cancel|product/tools/queue-gate.sh|s/ or .conclusion == "timed_out" or .conclusion == "cancelled")\] | sort_by/ or .conclusion == "timed_out")] | sort_by/|check-queue-gate.sh'
