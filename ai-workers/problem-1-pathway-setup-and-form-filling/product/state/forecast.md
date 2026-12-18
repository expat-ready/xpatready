Forecast F-20261218T1302Z (Fri 18 Dec 18:32 IST) - ESTIMATION.md (reference classes, CPM, Critical Chain)
inventory: to shape 8 · ready 65 · building 19 · in review 15 · founder gate 6 · CI/queue 11 · merged awaiting qa 9 rows · proven 110/110 · bugs open 233
rows by type: product 92, test 5, pipeline 22, records 5, docs 0
| Chain | P50 (medians) | Buffer (SSQ) | P90 = P50 + buffer | Buffer zone |
|---|---|---|---|---|
| flight | Tue 22 Dec 04:32 IST | 13.66 h | Tue 22 Dec 18:11 IST | - |
| film1 | Sun 20 Dec 05:02 IST | 10.48 h | Sun 20 Dec 15:31 IST | green (2% used, 0% done) |
| r1 | Tue 22 Dec 22:32 IST | 14.58 h | Wed 23 Dec 13:07 IST | green (1% used, 0% done) |
| after | Wed 23 Dec 15:02 IST | 15.31 h | Thu 24 Dec 06:20 IST | - |
critical chain to film1 (18 tasks; limiting resource: qa): PR-7736:retest -> CL-AD2:retest -> CL-A:retest -> CL-AM:retest -> PR-7741:retest -> CL-K:retest -> CL-L:retest -> PR-7751:retest -> CL-I-1:retest -> PR-7627:retest -> PR-7753:retest -> CL-C:retest -> CL-I-2:retest -> CL-AK:retest
critical chain to r1 (66 tasks; limiting resource: qa): PR-7484:retest -> CL-Y:retest -> CL-AO-1:retest -> CL-M-2:retest -> CL-AC-1:retest -> CL-AO-2:retest -> CL-N-4:retest -> CL-W-1:retest -> CL-O:retest -> CL-AO-3:retest -> CL-V-1:retest -> CL-X-2:retest -> CL-W-3:retest -> CL-W-2:retest
bounds for film1: engine 34.5 h >= CPM 7.53 h and >= resource bound 34.5 h (qa): PASS
bounds for r1: engine 100.0 h >= CPM 33.9 h and >= resource bound 100.0 h (qa): PASS
next starts: 18 Dec 18:32 build CL-AA1 build; 18 Dec 18:32 build CL-AH-1 build; 18 Dec 18:32 build CL-AM build; 18 Dec 18:32 build CL-Z-1 build; 18 Dec 18:32 build PR-6527 build; 18 Dec 18:32 build PR-7371 build; 18 Dec 18:32 build PR-7484 build; 18 Dec 18:32 build PR-7747 build; 18 Dec 18:32 build PR-7763 build; 18 Dec 18:32 build PR-7764 build; 18 Dec 18:32 qa QA-film1 retest; 18 Dec 18:32 lead UI-3 shape; 18 Dec 18:36 build CL-AI build; 18 Dec 18:36 build PR-7669 build; 18 Dec 18:36 build PR-7732 build; 18 Dec 18:37 build PR-7588 build; 18 Dec 18:42 build CL-AC-1 build; 18 Dec 18:42 build CL-AD2 build; 
levers (hours sooner, Film 1 / R1): +2 build lanes 0.0/0.0; +2 reviewer lanes 0.0/0.0; +1 check place (max_parallel_checks 3) 0.0/0.0; +1 qa retest lane 16.7/49.7; founder clicks at any hour 0.0/0.0
losses over 10 min (beside the plan, never in it): availability 0 min (main red: 0 failed batches in runs of 2+) · performance 0 min · quality 0 min (0 isolated failed batches; 0 Approve resets)
vs actual: Film 1 P50 Sun 20 Dec 04:52 IST -> Sun 20 Dec 05:02 IST, slip 10 min = unattributed (the Lead investigates)
Cite as forecast:F-20261218T1302Z
