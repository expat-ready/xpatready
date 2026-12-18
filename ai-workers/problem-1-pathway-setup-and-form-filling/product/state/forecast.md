Forecast F-20261218T1025Z (Fri 18 Dec 15:55 IST) - ESTIMATION.md (reference classes, CPM, Critical Chain)
inventory: to shape 8 · ready 70 · building 17 · in review 13 · founder gate 4 · CI/queue 8 · merged awaiting qa 12 rows · proven 110/110 · bugs open 233
rows by type: product 98, test 3, pipeline 14, records 5, docs 0
| Chain | P50 (medians) | Buffer (SSQ) | P90 = P50 + buffer | Buffer zone |
|---|---|---|---|---|
| flight | Tue 22 Dec 17:42 IST | 14.04 h | Wed 23 Dec 07:45 IST | - |
| film1 | Sat 19 Dec 23:42 IST | 9.6 h | Sun 20 Dec 09:18 IST | green (0% used, 0% done) |
| r1 | Tue 22 Dec 17:42 IST | 14.04 h | Wed 23 Dec 07:45 IST | green (0% used, 0% done) |
| after | Wed 23 Dec 08:12 IST | 14.69 h | Wed 23 Dec 22:54 IST | - |
critical chain to film1 (20 tasks; limiting resource: qa): CL-D:retest -> CL-AM:retest -> CL-I-1:retest -> CL-B:retest -> CL-I-2:retest -> PR-7741:retest -> CL-S:retest -> CL-I-3:retest -> CL-C:retest -> CL-AK:retest -> CL-G:retest -> CL-AD2:retest -> CL-L:retest -> CL-K:retest
critical chain to r1 (67 tasks; limiting resource: qa): CL-Y:retest -> CL-M-2:retest -> CL-X-1:retest -> CL-W-1:retest -> CL-P:retest -> CL-M-1:retest -> CL-AI:retest -> CL-O:retest -> CL-N-3:retest -> CL-W-2:retest -> CL-AA1:retest -> CL-N-1:retest -> CL-AB-2:retest -> PR-7484:retest
bounds for film1: engine 31.78 h >= CPM 9.63 h and >= resource bound 31.0 h (qa): PASS
bounds for r1: engine 97.78 h >= CPM 35.73 h and >= resource bound 97.0 h (qa): PASS
next starts: 18 Dec 15:55 build CL-AA1 build; 18 Dec 15:55 build CL-AD2 build; 18 Dec 15:55 build CL-AH-1 build; 18 Dec 15:55 build CL-AP build; 18 Dec 15:55 build CL-Z-1 build; 18 Dec 15:55 build PR-6527 build; 18 Dec 15:55 build PR-7371 build; 18 Dec 15:55 build PR-7484 build; 18 Dec 15:55 build PR-7732 build; 18 Dec 15:55 build PR-7736 build; 18 Dec 15:59 build PR-7057 build; 18 Dec 15:59 build PR-7742 build; 18 Dec 16:03 build PR-7546 build; 18 Dec 16:04 build PR-6677 build; 18 Dec 16:05 build CL-AJ-1 build; 18 Dec 16:05 build PR-7039 build; 18 Dec 16:05 build PR-7522 build; 18 Dec 16:05 build PR-7677 
levers (hours sooner, Film 1 / R1): +2 build lanes 0.0/0.0; +2 reviewer lanes 0.0/0.0; +1 check place (max_parallel_checks 3) 0.0/0.0; +1 qa retest lane 15.5/48.5; founder clicks at any hour 0.0/0.0
losses over 1440 min (beside the plan, never in it): availability 283 min (main red: 16 failed batches in runs of 2+) · performance 161 min · quality 2025 min (3 isolated failed batches; 41 Approve resets)
vs actual: first forecast
Cite as forecast:F-20261218T1025Z
