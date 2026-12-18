Forecast F-20261218T1252Z (Fri 18 Dec 18:22 IST) - ESTIMATION.md (reference classes, CPM, Critical Chain)
inventory: to shape 8 · ready 65 · building 19 · in review 15 · founder gate 6 · CI/queue 13 · merged awaiting qa 9 rows · proven 110/110 · bugs open 233
rows by type: product 94, test 8, pipeline 22, records 5, docs 0
| Chain | P50 (medians) | Buffer (SSQ) | P90 = P50 + buffer | Buffer zone |
|---|---|---|---|---|
| flight | Tue 22 Dec 14:52 IST | 14.13 h | Wed 23 Dec 05:00 IST | - |
| film1 | Sun 20 Dec 04:52 IST | 10.48 h | Sun 20 Dec 15:21 IST | green (0% used, 0% done) |
| r1 | Tue 22 Dec 22:22 IST | 14.58 h | Wed 23 Dec 12:57 IST | green (0% used, 0% done) |
| after | Wed 23 Dec 14:52 IST | 15.31 h | Thu 24 Dec 06:10 IST | - |
critical chain to film1 (18 tasks; limiting resource: qa): CL-A:retest -> PR-7753:retest -> PR-7627:retest -> PR-7741:retest -> CL-AD2:retest -> CL-I-1:retest -> PR-7751:retest -> CL-C:retest -> CL-K:retest -> CL-I-2:retest -> PR-7748:retest -> CL-L:retest -> CL-AM:retest -> CL-AK:retest
critical chain to r1 (66 tasks; limiting resource: qa): CL-W-3:retest -> CL-M-1:retest -> CL-F:retest -> CL-J-3:retest -> CL-V-3:retest -> CL-AB-3:retest -> CL-N-4:retest -> CL-P:retest -> PR-7484:retest -> CL-U:retest -> CL-Y:retest -> CL-J-4:retest -> CL-X-1:retest -> CL-AA1:retest
bounds for film1: engine 34.5 h >= CPM 7.53 h and >= resource bound 34.5 h (qa): PASS
bounds for r1: engine 100.0 h >= CPM 33.9 h and >= resource bound 100.0 h (qa): PASS
next starts: 18 Dec 18:22 build CL-AM build; 18 Dec 18:22 build PR-7057 build; 18 Dec 18:22 build PR-7464 build; 18 Dec 18:22 build PR-7588 build; 18 Dec 18:22 build PR-7669 build; 18 Dec 18:22 build PR-7723 build; 18 Dec 18:22 build PR-7732 build; 18 Dec 18:22 build PR-7763 build; 18 Dec 18:22 build PR-7764 build; 18 Dec 18:22 build PR-7765 build; 18 Dec 18:22 qa QA-film1 retest; 18 Dec 18:23 build PR-7677 build; 18 Dec 18:26 build PR-7484 build; 18 Dec 18:27 build CL-AC-1 build; 18 Dec 18:27 build PR-7546 build; 18 Dec 18:28 build CL-AH-1 build; 18 Dec 18:32 build CL-AA1 build; 18 Dec 18:32 build CL-AA2 
levers (hours sooner, Film 1 / R1): +2 build lanes 0.0/0.0; +2 reviewer lanes 0.0/0.0; +1 check place (max_parallel_checks 3) 0.0/0.0; +1 qa retest lane 16.7/49.7; founder clicks at any hour 0.0/0.0
losses over 1440 min (beside the plan, never in it): availability 173 min (main red: 11 failed batches in runs of 2+) · performance 170 min · quality 1830 min (2 isolated failed batches; 38 Approve resets)
vs actual: first forecast
Cite as forecast:F-20261218T1252Z
