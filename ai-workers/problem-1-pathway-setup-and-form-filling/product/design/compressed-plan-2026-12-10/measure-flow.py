#!/usr/bin/env python3
# Flow sample for the compressed plan: app-code PR build hours (first branch commit -> merge to main; median, p25, p75, p90),
# merges per clock hour (the queue's demonstrated peak), and revert merges. Same app-code paths and git-only method as
# design/cutlist-forecast-2026-12-10/measure-throughput.py. Read-only. Usage: python3 -I <this file> 2026-12-03 2026-12-10 (IST midnights, end exclusive)
import re, subprocess, statistics as S, collections as C, sys
from datetime import datetime, timedelta, timezone
IST=timezone(timedelta(hours=5,minutes=30)); P="ai-workers/problem-1-pathway-setup-and-form-filling"
APP=re.compile(rf"^{P}/prototype/studio/(api/src|web/src|engine|prisma|contracts|samples|packages)/")
lo=datetime.fromisoformat(sys.argv[1]).replace(tzinfo=IST); hi=datetime.fromisoformat(sys.argv[2]).replace(tzinfo=IST)
g=lambda *x: subprocess.run(["git",*x],capture_output=True,text=True,check=True).stdout
out=g("log","--first-parent","origin/main",f"--since={(lo-timedelta(days=1)).isoformat()}","--format=@@%H|%cI|%s","--name-only","--diff-merges=first-parent")
prs=[];cur=None
for l in out.splitlines():
  if l.startswith("@@"):
    h,d,s=l[2:].split("|",2);m=re.search(r"#(\d+) from (\S+)",s)
    cur=dict(h=h,t=datetime.fromisoformat(d).astimezone(IST),n=m and m.group(1),br=m and m.group(2) or "",app=False,s=s);prs.append(cur)
  elif l and cur and APP.match(l): cur["app"]=True
win=[p for p in prs if p["n"] and lo<=p["t"]<hi]; app=[p for p in win if p["app"]]
dur=[]
for p in app:
  ts=g("log",f"{p['h']}^1..{p['h']}^2","--format=%at").split()
  if ts: dur.append((p["t"].timestamp()-min(int(x) for x in ts))/3600)
dur.sort(); q=lambda f: dur[int(f*(len(dur)-1))]
print(f"app-code PR build hours (first commit->merge): n={len(dur)} median {S.median(dur):.1f} p25 {q(.25):.1f} p75 {q(.75):.1f} p90 {q(.9):.1f}")
hr=C.Counter(p["t"].strftime("%m-%d %H") for p in win)
print(f"all merges per clock hour: peak {max(hr.values())}, mean over active hours {len(win)/len(hr):.1f}, active hours {len(hr)}")
hra=C.Counter(p["t"].strftime("%m-%d %H") for p in app)
print(f"app-code merges per clock hour: peak {max(hra.values())}")
rev=[p for p in win if re.search(r"revert",p["br"]+p["s"],re.I)]
print(f"revert merges {len(rev)} of {len(win)}")
