# The deal of run-suites.sh --shard i/n (SUITE-SHARD-BALANCE, Lead 3, 15 Dec; moved here unchanged from run-suites.sh so
# check-flaky.sh and the proof in the PR deal with the same code). Input: one unit per line. Variables: n (parts), me
# (this part; 0 prints "<part>\t<unit>" for every unit), q (" a b c ": units that weigh 0, the quarantined where they are
# skipped), tf (tools/suite-times.tsv: "<suite>\t<seconds>"). Longest first, each unit into the part with the least time
# so far (the lowest number on a tie); a unit with no time weighs 30 s; check_runtime_r1a.ts stands for the three R1
# suites together. The same input gives the same deal on every machine, so the n parts together run each unit once.
BEGIN { while ((getline l < tf) > 0) { if (l ~ /^#/) continue; split(l, a, "\t"); t[a[1]] = a[2] } }
{ u[NR] = $0; w[NR] = (index(q, " " $0 " ") ? 0 : (($0 in t) ? t[$0] : 30)); if ($0 == "check_runtime_r1a.ts") w[NR] += t["check_runtime_r1c.cjs"] + t["check_runtime_r1d.ts"] }
END { for (i = 1; i <= NR; i++) o[i] = i
      for (i = 1; i <= NR; i++) for (j = i + 1; j <= NR; j++) if (w[o[j]] > w[o[i]] || (w[o[j]] == w[o[i]] && u[o[j]] < u[o[i]])) { x = o[i]; o[i] = o[j]; o[j] = x }
      for (k = 1; k <= n; k++) load[k] = 0
      for (i = 1; i <= NR; i++) { b = 1; for (k = 2; k <= n; k++) if (load[k] < load[b]) b = k; load[b] += w[o[i]]
        if (me == 0) printf "%d\t%s\n", b, u[o[i]]; else if (b == me) printf "%s ", u[o[i]] } }
