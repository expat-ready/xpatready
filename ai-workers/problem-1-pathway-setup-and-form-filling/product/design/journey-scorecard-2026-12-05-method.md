# Journey scorecard method and raw counts (5 Dec, main 5a8e2fd52, revision 2)

Re-run: extract main's journeys and qa files into a folder, then run sig.py → score.py → gen_table.py, and depth.py → gen_depth.py (catch.py holds the hand-written tester lines). The walk results came from walk-result-* artifacts of walks.yml runs since 1 Dec.

## sig.py
```python
import re,glob,os,json,sys
D=sys.argv[1]
out=[]
def c(p,t,f=0): return len(re.findall(p,t,f))
for fn in sorted(glob.glob(D+'/j_*.ts'),key=lambda x:int(re.findall(r'j_(\d+)',x)[0])):
    t=open(fn).read(); n=int(re.findall(r'j_(\d+)',fn)[0])
    head='\n'.join(l for l in t.split('\n') if l.startswith('//'))[:1500]
    code='\n'.join(l for l in t.split('\n') if not l.strip().startswith('//'))
    imp=re.findall(r'import "\./(j_\d+)\.ts"',t)
    rows=sorted(set(re.findall(r'R1\.(\d+[a-z]?)',head)),key=lambda x:int(re.match(r'\d+',x).group()))
    s=dict(j=n,lines=t.count('\n'),alias=imp,rows=rows,
      browser=c(r'chromium\.launch|newPage\(',code),
      ui=c(r'getByRole|getByLabel|getByText|getByPlaceholder|\.click\(|\.fill\(|locator\(',code),
      goto=c(r'\.goto\(',code),
      fetch=c(r'fetch\(',code),
      role=c(r'\b40[13]\b|wrong role|forbidden|refus|not allowed|permission|no right|without the right|already has',code,re.I),
      err=c(r'\b4(00|09|22)\b|invalid|required|must |error message|role="alert"|alert',code,re.I),
      recov=c(r'reload\(|goBack|restart|retry|undo|double.?click|dblclick|try again',code,re.I),
      data=c(r'\bselect\b.+\bfrom\b|psql|\$queryRaw|db\.[a-z]\w*\.(find|count|aggregate)|sql\(|query\(|audit',code,re.I),
      dbwrite=c(r'db\.\w+\.(create|update|upsert|delete)|\$executeRaw',code),
      axe=c(r'axe|AxeBuilder|checkA11y|a11y',code,re.I),
      kbd=c(r'keyboard\.press|press\("Tab|Tab"\)',code),
      sizes=c(r'setViewportSize|viewport\s*:',code),
      w400=c(r'\b(3[2-9]\d|400)\b\s*,?\s*height|width:\s*(3\d\d|400)\b',code),
      fake=c(r'fake|stub|mock|simulat',code,re.I),
      held=c(r'HELD',code),
      strict=c(r'JOURNEY_STRICT|browser\.ts|acceptance/lib',t),
      perf=c(r'LCP|CLS|performance\.|timing|budget',code),
      ai=c(r'AI|model|origin|source',code),
      checks=c(r'\bok\(|PASS',code),
      title=head.split('\n')[0][:220])
    out.append(s)
json.dump(out,open(sys.argv[2],'w'),indent=0)
for s in out: print(s['j'],s['lines'],'alias' if s['alias'] else '', 'rows',','.join(s['rows'][:6]),'| br',s['browser'],'ui',s['ui'],'fetch',s['fetch'],'role',s['role'],'err',s['err'],'rec',s['recov'],'data',s['data'],'dbw',s['dbwrite'],'axe',s['axe'],'kbd',s['kbd'],'vp',s['sizes'],'fake',s['fake'],'held',s['held'],'strict',s['strict'])
```

## score.py
```python
import json,re,sys
S=sys.argv[1]
sig={s['j']:s for s in json.load(open(S+'/sig.json'))}
st={}
for l in open(S+'/r1.tsv'):
    c=l.rstrip('\n').split('\t'); st[c[0][3:]]=c
walked={6:'flaky',58:'green',64:'green',75:'green',95:'green',111:'green',113:'green'}
noscreen={4,9,13,59,65,91,96,106,107}  # header says no screen yet / API by design
widths={}
import glob
D=S+'/m/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/'
for f in glob.glob(D+'j_*.ts'):
    n=int(re.findall(r'j_(\d+)',f)[0]); t=open(f).read()
    ws=set(int(x) for x in re.findall(r'width: ?(\d{3,4})',t))
    for arr in re.findall(r'\[([\d ,]+)\]',t):
        nums=[int(x) for x in re.findall(r'\d+',arr)]
        if any(x in (1024,1440) for x in nums) and all(300<=x<=1920 for x in nums): ws|=set(nums)
    widths[n]=(sorted(ws),'scrollWidth' in t,'setViewportSize' in t)
crit=['row','screens','roles','errors','recovery','data','a11y','sizes','real','stable']
names={'row':'row named','screens':'walks real screens','roles':'role refusals','errors':'error messages','recovery':'recovery','data':'data underneath','a11y':'accessibility','sizes':'screen sizes','real':'real path, no fakes','stable':'walked green lately'}
fixes={'screens':'walk the row\'s screens by clicks and reading, API only for the data check',
 'roles':'add a wrong-role walk: refused on screen and 403 by URL',
 'errors':'add a bad-input step that reads the field message a person sees',
 'recovery':'add reload mid-step, back, double click and retry after a failed save',
 'data':'read the record, its values and the audit line back after each step',
 'a11y':'run axe on each state and walk the main path by keyboard only',
 'sizes':'repeat the main path at 400 and 1024 px with no sideways scroll',
 'real':'replace the fake or seeded step with the real path or label it HELD',
 'stable':'walk it nightly on main; today it runs only when its file changes',
 'row':'name the row and each Done-when clause in the header and step names'}
rows=[]
for n,s in sorted(sig.items()):
    base=sig[30] if s['alias'] else s
    sc={}
    sc['row']=0.5 if s['alias'] else (1 if s['rows'] else 0.5)
    b=base
    sc['screens']=1 if (b['browser'] and b['ui']>=30) else (0.5 if (b['browser'] and b['ui']>0) or n in noscreen else 0)
    sc['roles']=1 if b['role']>=8 else (0.5 if b['role']>=3 else 0)
    sc['errors']=1 if b['err']>=6 else (0.5 if b['err']>=1 else 0)
    sc['recovery']=1 if b['recov']>=3 else (0.5 if b['recov']>=1 else 0)
    sc['data']=1 if b['data']>=6 else (0.5 if b['data']>=1 else 0)
    sc['a11y']=1 if (b['axe']>=5 and b['kbd']>0) else (0.5 if b['axe']>0 or b['kbd']>0 else 0)
    w,sw,svs=widths[30 if s['alias'] else n]
    sc['sizes']=1 if (len(w)>=2 and sw and any(x<=420 for x in w)) else (0.5 if (len(w)>=2 or sw) else 0)
    sc['real']=0 if b['fake']>=10 else (0.5 if (b['fake']>=3 or b['dbwrite']>=3) else 1)
    sc['stable']={'green':1,'flaky':0.5}.get(walked.get(n),0.5)
    if n in noscreen:
        sc['a11y']=None; sc['sizes']=None
    vals=[v for v in sc.values() if v is not None]
    tot=round(sum(vals)/len(vals)*10*2)/2
    low=[k for k in crit if sc[k]==0]+[k for k in crit if sc[k]==0.5]
    r=','.join('R1.'+x for x in s['rows']) or 'R1.%d'%n
    stat=st.get(str(n),['','','','?'])[3]
    rows.append(dict(j=n,rows=r,status=stat,score=tot,sc=sc,zeros=[k for k in crit if sc[k]==0],gaps=[names[k] for k in low[:4]],fix=fixes[low[0]] if low else '-',alias=bool(s['alias']),widths=w))
json.dump(rows,open(S+'/scores.json','w'))
avg=sum(r['score'] for r in rows)/len(rows)
print('n',len(rows),'avg %.2f'%avg,'pass',sum(1 for r in rows if r['score']>=8 and not r['zeros']))
from collections import Counter
print('zero counts',Counter(k for r in rows for k in r['zeros']))
print('half/zero counts',Counter(k for r in rows for k in crit if r['sc'][k] is not None and r['sc'][k]<1))
for r in sorted(rows,key=lambda r:r['score'])[:14]: print(r['j'],r['score'],r['zeros'],r['status'])
print('dist',Counter(r['score'] for r in rows))
```

## gen_table.py
```python
import json,sys
S=sys.argv[1]
r=json.load(open(S+'/scores.json'))
st={}
for l in open(S+'/r1.tsv'):
    c=l.rstrip('\n').split('\t'); st[c[0]]=c
ab=['row','screens','roles','errors','recovery','data','a11y','sizes','real','stable']
def f(v): return '–' if v is None else ('1' if v==1 else ('½' if v==0.5 else '**0**'))
noscreen={4,9,13,59,65,91,96,106,107}
print('| Journey | R1 row (plain name) · status | Rw Sc Ro Er Rc Da Ax Sz Re St | Score | Pass | Main gaps | Fix in one line |')
print('|---|---|---|---|---|---|---|')
for x in sorted(r,key=lambda x:x['j']):
    first=x['rows'].split(',')[0]
    nm=st.get(first,['','?','','?'])
    name=nm[1].split(' ',1)[1][:48] if ' ' in nm[1] else nm[1]
    stat=nm[3].split(' ')[0].replace('Not','Not built')
    rows=x['rows'] + (' (alias of j_30)' if x['alias'] else '')
    p='yes' if x['score']>=8 and not x['zeros'] else 'no'
    gaps=', '.join(x['gaps'][:3]) or '—'
    fix=x['fix']
    if x['j'] in noscreen and fix.startswith('add reload'): fix='send the same request twice and restart the API mid-step; check one record and a clear refusal'
    print(f"| j_{x['j']} | {rows} {name} · {stat} | {' '.join(f(x['sc'][k]) for k in ab)} | {x['score']:g} | {p} | {gaps} | {fix} |")
```

## depth.py
```python
import re,glob,json,sys
D=sys.argv[1]; S=sys.argv[2]
sc={x['j']:x for x in json.load(open(S+'/scores.json'))}
P={'Owner':r'\bOwner\b','Admin':r'\bAdmin(istrator)?\b','Case Manager':r'Case Manager','Case Officer/agent':r'Case Officer|\bagent\b|RCIC|licensed','Billing':r'Billing and finance|\bBilling\b','client':r'[Cc]lient [A-Z]\b|secure link|applicant|portal|case client','public visitor':r'booker|visitor|public page|prospect','platform staff':r'Platform Owner|our console|our staff','second firm':r'firm B|second firm|other firm|another firm'}
U={'wrong input':r'\b4(00|22)\b|invalid|required|too long|must ','no permission':r'\b40[13]\b|forbidden|refus|not allowed|no right','network error':r'setOffline|route\([^)]*\)[^;]*(abort|status: ?5\d\d)','session expiry':r'session.{0,40}(expir|ended|revoked)|Sign out everywhere|signed out|token.{0,20}expir','retry after failure':r'retry|try again|again after|re-?send|second try','reload/back':r'reload\(|goBack|goForward','double submit / two tabs':r'dblclick|double|two tabs|second tab|at once|concurren|Promise\.all\(\[.*(post|click)','long / non-English text':r'é|ñ|ü|中|अ|ا|10[ _]?000|\.repeat\(\d{3,}','audit trail':r'audit','phone width':r'width: ?(3[2-9]\d|4[01]\d)\b|\[ ?(3[2-9]\d|400)\s*,\s*\d|,\s*(3[2-9]\d|400)\s*\]'}
out={}
for f in glob.glob(D+'/j_*.ts'):
    n=int(re.findall(r'j_(\d+)',f)[0]); t=open(f).read()
    if re.search(r'import "\./j_30\.ts"',t): t=open(D+'/j_30.ts').read()
    t='\n'.join(l for l in t.split('\n') if not l.strip().startswith('//'))
    t=re.sub(r'PrismaClient|waitForTimeout|setTimeout|timeout:\s*\d+|--ttl|\bttl\b','',t)
    t=re.sub(r'.*xr-(staff|system)-session.*','',t)
    per=[k for k,p in P.items() if re.search(p,t)]
    un={k:bool(re.search(p,t,re.I)) for k,p in U.items()}
    out[n]=dict(personas=per,unhappy=un)
import os
for n in out: out[n]['inject']=bool(re.search(r'setItem\("xr-staff-session"',open(D+'/j_%d.ts'%n).read()))
json.dump(out,open(S+'/depth.json','w'))
from collections import Counter
print('journeys covering each:',{k:sum(1 for v in out.values() if v['unhappy'][k]) for k in U})
print('persona count dist',Counter(len(v['personas']) for v in out.values()))
print('persona coverage',{k:sum(1 for v in out.values() if k in v['personas']) for k in P})
```

## gen_depth.py
```python
import json,re,sys
S=sys.argv[1]
d={int(k):v for k,v in json.load(open(S+'/depth.json')).items()}
sc={x['j']:x for x in json.load(open(S+'/scores.json'))}
exec(open(S+'/catch.py').read())
C[64]="an upload resumed after the browser is closed and reopened, a 200 MB phone scan at 400 px, and a resume by a different staff member"
C[35]="a Windows-1252 CSV saved from Excel, 2,000 rows with blank lines, and undoing a wrong import"
name={}
for l in open(S+'/r1.tsv'):
    c=l.rstrip('\n').split('\t'); name[c[0]]=c[1].split(' ',1)[1] if ' ' in c[1] else c[1]
noscreen={4,9,13,59,65,91,96,106,107}
U=['wrong input','network error','session expiry','retry after failure','reload/back','double submit / two tabs','long / non-English text']
print('| Journey · row | Roles walked | Signs in by screen? | Unhappy paths covered (of 8) | Audit read | Phone · axe | What an experienced human tester would catch that this journey misses |')
print('|---|---|---|---|---|---|---|')
for n in sorted(d):
    v=d[n]; s=sc[n]; u=v['unhappy']
    cov=[k for k in U if u[k]]+(['no permission'] if (s['sc']['roles'] or 0)>=0.5 else [])
    per=', '.join(v['personas']) or '—'
    nm=name.get(s['rows'].split(',')[0],'')
    signin='no screen (API)' if n in noscreen else ('no: session injected' if v['inject'] else 'yes')
    ax=s['sc']['a11y']; ph=any(w<=420 for w in s['widths'])
    pa='–' if ax is None else (('phone ✓' if ph else 'phone ✗')+' · '+('axe ✓' if ax else 'axe ✗'))
    print(f"| j_{n} · {s['rows']} {nm[:40]} | {per} | {signin} | {len(cov)}: {', '.join(cov) or '—'} | {'yes' if u['audit trail'] else 'no'} | {pa} | {C[n][0].upper()+C[n][1:]}. |")
```

## catch.py
```python
C={
4:"a staff member of firm B pastes firm A's case id into every list, search and export URL, and a background job (reminder, export) runs for one firm while another firm's data is in the same batch",
5:"a lost phone with two-step on (recovery path), a passkey added on a second laptop, and a leaver's open browser tab still working after the Owner deactivates them",
6:"a Case Officer's bookmarked 'all cases' link after their role is narrowed, and buttons that show but fail with 403 instead of being hidden",
8:"the Owner's own edits appearing in the log, and a time shown in the firm's zone versus UTC on the export",
9:"a reminder due during a deploy or restart actually reaching the client's inbox once, not twice, and a failed job visible to someone",
10:"pasting a name with an emoji, a 5,000-character note and a French address into real forms, and the message pointing at the right field",
13:"an error a firm user actually sees (500 page) having the request id staff can quote to support, and no personal value in the alert",
19:"the same email signing up twice, an expired confirm link, and the trial end date shown to the Owner matching what billing charges",
20:"the seat limit hit while inviting the 6th staff member, the message naming the plan, and an upgrade unlocking it without reload",
21:"a firm in Quebec (GST+QST) and one in Ontario (HST) on the same day, and an invoice PDF a firm's accountant can read",
23:"a 4 MB logo, a transparent PNG on a dark header, and the firm's colour failing contrast on buttons",
24:"a firm changing its web address while clients hold old links, and a look-alike address refused",
26:"the form submitted by a fast bot, twice by a person on slow mobile data, and in French",
27:"a lead with no source (typed by staff) and a source that later changes; reports splitting by source correctly",
28:"consent withdrawn for marketing but kept for case updates, and the next bulk email skipping only the right people",
29:"two people with the same name and date of birth, a typo in the email, and merging the wrong pair then undoing",
30:"a board with 500 leads on a laptop and a phone, filters kept after Back, and drag-and-drop by keyboard",
31:"the same as j_30 (alias): its own row's Won rules get no walk of their own",
32:"two managers assigning the same lead at once, and the new owner getting a notification",
33:"a number typed as (416) 555-0101, +44, and with an extension; click-to-call on a phone",
35:"a spreadsheet from Excel with accents (é), blank rows, 2,000 contacts, and duplicates of existing people",
37:"two visitors booking the last slot within a second, on phones, and the loser told clearly",
38:"a booking across a daylight-saving change, and the invite opened in Outlook and Google showing the same time",
39:"a week view on a phone, an all-day time off overlapping a booking, and a time zone change of the staff member",
41:"end time before start, a time off over an existing booking, and the public page updating without cache delay",
42:"the cancel link clicked twice, after the slot passed, and forwarded to someone else",
45:"a merge field with no value (client has no middle name) and the preview matching the sent email",
46:"pasting from Word with smart quotes and bullets, and a 20,000-character template",
48:"a hard bounce shown to staff on the lead page, and the visitor not told 'we sent it' when nothing was sent",
49:"unsubscribe from a phone mail app, re-subscribe, and a staff member overriding it by mistake",
50:"100 unread notifications, mark-all-read, and a notification about a record the user can no longer see",
53:"an unlicensed staff member trying to send, a template marking 0 of 26 items, and editing after send",
54:"a client signing on a phone, a declined signature, and the evidence file opened by a regulator",
55:"re-issue after the client already signed the old one, and offline signing uploaded as a photo",
56:"a client in another province than the firm, government fees passed through without tax, and a credit note",
58:"a payment split between trust and operating, a bank deposit that does not match, and a month-end reconciliation",
59:"a line of 0.005 cents, 33.33% discounts, and mixed currencies refused on screen, not only in the API",
60:"the deposit amount changed after signature and the client paying from a phone",
61:"the single-use link opened twice, on two devices, and after expiry; a card declined then retried",
64:"a 200 MB scan from a phone on a train, switching tabs mid-upload, and the same file uploaded twice",
65:"a file opened by a staff member of another firm through a copied link, and a deleted version still restorable",
67:"a .exe renamed to .pdf, a HEIC photo from an iPhone, and a password-protected PDF",
68:"a 300-page PDF preview on a phone, rotated scans, and zoom by keyboard",
69:"the same as j_68 plus staff marking a page unreadable and the client seeing why",
70:"a passport expiring in 5 months on a 6-month rule, a translation missing its certificate, and dates written 05/06/2026",
72:"a case with 6 applicants (spouse, children), a representative change mid-case, and a child turning 22",
74:"a deadline on a statutory holiday, a weekend, and the reminder reaching the right person after reassignment",
75:"a colleague leaving with 40 open tasks, and tasks due 'today' for staff in two time zones",
76:"an empty note, a 10,000-character note, and the timeline order when two notes land in the same second",
77:"a UCI typed with spaces, a decision recorded then corrected, and a closed case reopened",
79:"a new, empty firm (no NaN or zeros by mistake), a Case Officer without money rights, and an export opened in Excel",
85:"a request past 30 days, a legal hold placed after deletion started, and the requester's identity check",
86:"a breach affecting two firms, a notice sent in French, and the timeline a regulator would ask for",
87:"the same as j_86 for the firm notices, plus a firm Owner who never opens the notice",
88:"an Owner searching 50,000 audit lines, filtering by person, and exporting with the firm's time zone",
89:"the pricing page on a phone, yearly/monthly toggle, and a price shown with tax rules for a Quebec visitor",
90:"sign-up with a mistyped email, a used email, and a trial ending while the Owner is signed in",
91:"a declined card, a downgrade below current seats, cancel and re-subscribe, all by screens (today it is wiring only)",
92:"a firm with offices in two time zones, and staff seeing times in their own office's zone",
93:"our support staff opening a firm's data without a reason, and the firm seeing that access in its log",
95:"a custom field deleted while a saved view filters on it, and a field named in French",
96:"a refund larger than the payment, a write-off reversed, and a payment plan missed",
98:"the same company engaged twice, a contact who leaves the company, and an LMIA date in the past",
100:"terms changed after acceptance, acceptance on a phone, and a staff member who never accepted being blocked politely",
102:"a search for 'Garcia' finding 'García', a partial email, and a person from another firm never shown",
104:"a consultation booked before the agreement is signed, and the agreement signed after the meeting",
105:"a leaving firm's data download, the keep period ending on a holiday, and a hold stopping deletion",
106:"a CRS score with a spouse, French test scores and a job offer, checked against IRCC's own calculator",
107:"a provincial stream changing its rule mid-year, and a client copy read on a phone",
108:"a conflict found with a former client, the check overridden with a reason, and the audit of who decided",
109:"a complaint against the Owner (who reviews it?), and a complaint closed then reopened",
110:"an ID photo that is blurry, an expired passport, and a name spelled differently from the case",
111:"a statement across a year end, a client with two currencies, and an export an accountant can import",
113:"a user mid-form when maintenance starts, the banner in French, and the API answering 503 with retry time",
}
```

## Walk results since 1 Dec (walk.json): journey exit pass/fail
```
j_75 0 12/0 x3; j_6 0 63/0 (one earlier failed job); j_95 24/0; j_64 27/0 x2; j_58 25/0 x2; j_113 11/0 x2; j_111 2 green jobs
```

## Raw signals (sig.json)
```json
[
{
"j": 4,
"lines": 143,
"alias": [],
"rows": [
"4",
"5"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 3,
"err": 1,
"recov": 0,
"data": 41,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 1,
"checks": 21,
"title": "// J-4 (map row 4, R1.4 \"Each query runs inside its firm\"; PF-12, PF-12b parts 1-2, PF-12b3): qa's API walk on an"
},
{
"j": 5,
"lines": 227,
"alias": [],
"rows": [
"5",
"6"
],
"browser": 2,
"ui": 48,
"goto": 6,
"fetch": 3,
"role": 22,
"err": 5,
"recov": 0,
"data": 42,
"dbwrite": 0,
"axe": 10,
"kbd": 2,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 4,
"checks": 25,
"title": "// J-5 part 1 (map row 5, R1.5: staff sign-in with two-step, lock-out on leaving): the join-and-walk row (BACKLOG J-5;"
},
{
"j": 6,
"lines": 294,
"alias": [],
"rows": [
"6"
],
"browser": 2,
"ui": 43,
"goto": 7,
"fetch": 3,
"role": 29,
"err": 3,
"recov": 0,
"data": 46,
"dbwrite": 0,
"axe": 9,
"kbd": 2,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 3,
"checks": 37,
"title": "// J-6 part 1 (map row 6, R1.6: own versus all; money and licence apart): the join-and-walk row (rows rev 16.11 (b),"
},
{
"j": 8,
"lines": 279,
"alias": [],
"rows": [
"8"
],
"browser": 2,
"ui": 5,
"goto": 3,
"fetch": 3,
"role": 22,
"err": 0,
"recov": 0,
"data": 73,
"dbwrite": 0,
"axe": 8,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 0,
"checks": 29,
"title": "// J-8 (map row 8, R1.8 \"Audit trail nobody can edit\"; P-728, brief build-lead-c-briefs/AUD-1m-2.md, joined in AUD-1m"
},
{
"j": 9,
"lines": 63,
"alias": [],
"rows": [],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 3,
"role": 0,
"err": 0,
"recov": 3,
"data": 3,
"dbwrite": 3,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 1,
"checks": 5,
"title": "// J-9 (map rows 9 + 13, background jobs; logs, metrics and alerts): PF-23w's walk (rows rev 16.11 (b)), on an isolated"
},
{
"j": 10,
"lines": 556,
"alias": [],
"rows": [
"10"
],
"browser": 2,
"ui": 21,
"goto": 2,
"fetch": 1,
"role": 10,
"err": 19,
"recov": 0,
"data": 49,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 6,
"checks": 16,
"title": "// J-10 (map row 10, R1.10: checking every input), written by the qa lane (22 Nov) ahead of PF-28 parts 3-5 (#2909, #2931,"
},
{
"j": 13,
"lines": 165,
"alias": [],
"rows": [
"13"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 16,
"err": 8,
"recov": 0,
"data": 2,
"dbwrite": 6,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 10,
"checks": 15,
"title": "// J-13 (map row 13, R1.13 logs, metrics, error reports, alerts): the walk of PF-23m, on an isolated copy of the running"
},
{
"j": 19,
"lines": 167,
"alias": [],
"rows": [
"19"
],
"browser": 2,
"ui": 39,
"goto": 3,
"fetch": 1,
"role": 1,
"err": 1,
"recov": 0,
"data": 39,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 24,
"title": "// J-19 (map row 19, R1.19: a firm is created once, with plan, trial and owner): the join-and-walk for the item, over"
},
{
"j": 20,
"lines": 492,
"alias": [],
"rows": [
"20"
],
"browser": 2,
"ui": 146,
"goto": 7,
"fetch": 5,
"role": 21,
"err": 20,
"recov": 0,
"data": 87,
"dbwrite": 0,
"axe": 11,
"kbd": 6,
"sizes": 2,
"w400": 0,
"fake": 1,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 15,
"checks": 65,
"title": "// J-20 (map row 20, R1.20: one entitlement check; seat and plan limits; downgrade check; invite many): the join-and-walk"
},
{
"j": 21,
"lines": 147,
"alias": [],
"rows": [
"21"
],
"browser": 2,
"ui": 53,
"goto": 3,
"fetch": 3,
"role": 5,
"err": 3,
"recov": 0,
"data": 21,
"dbwrite": 0,
"axe": 11,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 15,
"title": "// J-21 (map row 21, R1.21: our own invoices with sales tax): the join-and-walk for the row, over PF-5 part 2 (the"
},
{
"j": 23,
"lines": 268,
"alias": [],
"rows": [
"23"
],
"browser": 5,
"ui": 68,
"goto": 6,
"fetch": 3,
"role": 18,
"err": 5,
"recov": 0,
"data": 16,
"dbwrite": 1,
"axe": 5,
"kbd": 4,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 14,
"title": "// J-23 (map row 23, R1.23: the firm's logo, colour, sender name, favicon and banner), written by the qa lane (22 Nov) ahead"
},
{
"j": 24,
"lines": 252,
"alias": [],
"rows": [
"24"
],
"browser": 7,
"ui": 6,
"goto": 2,
"fetch": 0,
"role": 18,
"err": 14,
"recov": 0,
"data": 20,
"dbwrite": 2,
"axe": 5,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 6,
"checks": 15,
"title": "// J-24 (map row 24, R1.24: each firm's own web address), written by the qa lane (23 Nov) ahead of PF-25w and J-24, because"
},
{
"j": 26,
"lines": 167,
"alias": [],
"rows": [
"26"
],
"browser": 6,
"ui": 72,
"goto": 5,
"fetch": 3,
"role": 3,
"err": 1,
"recov": 0,
"data": 40,
"dbwrite": 0,
"axe": 7,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 5,
"checks": 18,
"title": "// J-26 (R1.26: public enquiry form, hardened against abuse; Lead 2 (series 3) on #2451: the journey merges in the item's"
},
{
"j": 27,
"lines": 144,
"alias": [],
"rows": [
"27",
"28",
"30"
],
"browser": 2,
"ui": 40,
"goto": 5,
"fetch": 3,
"role": 5,
"err": 3,
"recov": 0,
"data": 25,
"dbwrite": 0,
"axe": 0,
"kbd": 1,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 29,
"checks": 11,
"title": "// J-27 (R1.27, every lead carries a source: form, embed with campaign, manual; a lead without one refused by the"
},
{
"j": 28,
"lines": 263,
"alias": [],
"rows": [
"28"
],
"browser": 7,
"ui": 44,
"goto": 3,
"fetch": 2,
"role": 12,
"err": 7,
"recov": 0,
"data": 56,
"dbwrite": 3,
"axe": 6,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 6,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 29,
"checks": 30,
"title": "// J-28 (map row 28, R1.28: consent recorded per purpose; brief design/lead-b-briefs/J-rows.md \u00a7J-28 on lead-b-front-office,"
},
{
"j": 29,
"lines": 303,
"alias": [],
"rows": [
"29"
],
"browser": 6,
"ui": 52,
"goto": 7,
"fetch": 3,
"role": 9,
"err": 2,
"recov": 23,
"data": 47,
"dbwrite": 0,
"axe": 8,
"kbd": 1,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 3,
"checks": 27,
"title": "// J-29 (map row 29, R1.29: one person record; duplicate warning; safe merge): the join-and-walk for the row, over FO-1a"
},
{
"j": 30,
"lines": 365,
"alias": [],
"rows": [
"30",
"31"
],
"browser": 2,
"ui": 180,
"goto": 22,
"fetch": 5,
"role": 24,
"err": 8,
"recov": 23,
"data": 66,
"dbwrite": 0,
"axe": 11,
"kbd": 12,
"sizes": 8,
"w400": 1,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 10,
"checks": 45,
"title": "// J-30 (R1.30 lead lists, filters and board; R1.31 stage kinds, Won never by a person's move, totals per currency):"
},
{
"j": 31,
"lines": 8,
"alias": [
"j_30"
],
"rows": [
"30",
"31"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 0,
"role": 0,
"err": 0,
"recov": 0,
"data": 0,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 0,
"checks": 0,
"title": "// J-31 (R1.31 stage kinds; Won only by a signature or Convert, never by a person's move; totals per currency, never"
},
{
"j": 32,
"lines": 170,
"alias": [],
"rows": [
"32",
"33"
],
"browser": 2,
"ui": 57,
"goto": 8,
"fetch": 3,
"role": 7,
"err": 0,
"recov": 2,
"data": 28,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 11,
"title": "// J-32 (R1.32, assign, take, reassign; Unassigned): the screen part's walk on an isolated copy of the running app (its own"
},
{
"j": 33,
"lines": 197,
"alias": [],
"rows": [
"33"
],
"browser": 2,
"ui": 64,
"goto": 5,
"fetch": 2,
"role": 2,
"err": 10,
"recov": 0,
"data": 43,
"dbwrite": 1,
"axe": 8,
"kbd": 1,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 2,
"checks": 20,
"title": "// J-33 (R1.33, phone numbers; FO-9a's phone part, brief lead-b-briefs/FO-9a.md amendment 19 Nov 11:23 IST, Lead B; J4"
},
{
"j": 35,
"lines": 254,
"alias": [],
"rows": [
"35"
],
"browser": 4,
"ui": 82,
"goto": 8,
"fetch": 2,
"role": 9,
"err": 3,
"recov": 19,
"data": 29,
"dbwrite": 1,
"axe": 5,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 13,
"checks": 17,
"title": "// J-35 (map row 35, R1.35: \"Contacts import from a spreadsheet\"), the acceptance journey for the row: PF-10s (My account \u2192"
},
{
"j": 37,
"lines": 195,
"alias": [],
"rows": [
"37"
],
"browser": 3,
"ui": 37,
"goto": 2,
"fetch": 2,
"role": 9,
"err": 0,
"recov": 4,
"data": 10,
"dbwrite": 4,
"axe": 10,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 2,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 18,
"title": "// J-37 (map row 37, R1.37 public booking page; no double booking): the join-and-walk row (rows rev 16.11 (b), brief"
},
{
"j": 38,
"lines": 427,
"alias": [],
"rows": [
"38",
"40"
],
"browser": 6,
"ui": 81,
"goto": 6,
"fetch": 4,
"role": 2,
"err": 1,
"recov": 0,
"data": 10,
"dbwrite": 5,
"axe": 14,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 1,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 36,
"title": "// J-38 (map rows 38 + 40, R1.38 time zones and R1.40 calendar invite files): the join-and-walk row (rows rev 16.11 (b),"
},
{
"j": 39,
"lines": 233,
"alias": [],
"rows": [
"39"
],
"browser": 2,
"ui": 80,
"goto": 2,
"fetch": 1,
"role": 9,
"err": 3,
"recov": 0,
"data": 8,
"dbwrite": 8,
"axe": 7,
"kbd": 2,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 1,
"checks": 19,
"title": "// J-39 (map row 39, R1.39: the staff calendar screen), written by the qa lane (22 Nov) because no j_39 was on main. It"
},
{
"j": 41,
"lines": 157,
"alias": [],
"rows": [
"41"
],
"browser": 2,
"ui": 35,
"goto": 2,
"fetch": 1,
"role": 1,
"err": 0,
"recov": 0,
"data": 1,
"dbwrite": 3,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 11,
"title": "// J-41 (map row 41, R1.41: staff hours and time off): the join-and-walk row (rows rev 16.11 (b); brief"
},
{
"j": 42,
"lines": 327,
"alias": [],
"rows": [
"42"
],
"browser": 2,
"ui": 114,
"goto": 5,
"fetch": 2,
"role": 7,
"err": 2,
"recov": 0,
"data": 22,
"dbwrite": 7,
"axe": 15,
"kbd": 1,
"sizes": 1,
"w400": 0,
"fake": 1,
"held": 0,
"strict": 1,
"perf": 8,
"ai": 0,
"checks": 25,
"title": "// J-42 (map row 42, R1.42: reschedule or cancel by link; outcomes; consult record): the join-and-walk row (BACKLOG J-42;"
},
{
"j": 45,
"lines": 279,
"alias": [],
"rows": [
"45",
"46"
],
"browser": 2,
"ui": 54,
"goto": 4,
"fetch": 3,
"role": 11,
"err": 16,
"recov": 0,
"data": 21,
"dbwrite": 0,
"axe": 9,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 3,
"checks": 18,
"title": "// J-45 (map row 45, R1.45: \"Firm templates, field picker, preview with a real record\"), the acceptance journey for the"
},
{
"j": 46,
"lines": 299,
"alias": [],
"rows": [
"46"
],
"browser": 6,
"ui": 46,
"goto": 6,
"fetch": 1,
"role": 10,
"err": 9,
"recov": 1,
"data": 27,
"dbwrite": 1,
"axe": 5,
"kbd": 10,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 18,
"title": "// J-46 (map row 46, R1.46: \"Template text editor (a plain text box)\"), written by the qa lane (23 Nov) as the acceptance"
},
{
"j": 48,
"lines": 336,
"alias": [],
"rows": [
"48"
],
"browser": 2,
"ui": 34,
"goto": 4,
"fetch": 3,
"role": 13,
"err": 18,
"recov": 0,
"data": 45,
"dbwrite": 2,
"axe": 11,
"kbd": 1,
"sizes": 4,
"w400": 0,
"fake": 13,
"held": 4,
"strict": 1,
"perf": 0,
"ai": 17,
"checks": 32,
"title": "// J-48 (map row 48, R1.48: \"Each message shows Sent, Delivered, Bounced or Failed from the provider's test events; a hard"
},
{
"j": 49,
"lines": 225,
"alias": [],
"rows": [
"49"
],
"browser": 2,
"ui": 33,
"goto": 3,
"fetch": 3,
"role": 4,
"err": 4,
"recov": 0,
"data": 24,
"dbwrite": 1,
"axe": 11,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 19,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 12,
"checks": 23,
"title": "// J-49 (map row 49, R1.49: \"A send without the purpose's consent is refused before it leaves, on every path; one-click"
},
{
"j": 50,
"lines": 237,
"alias": [],
"rows": [
"50"
],
"browser": 4,
"ui": 34,
"goto": 7,
"fetch": 1,
"role": 4,
"err": 2,
"recov": 1,
"data": 20,
"dbwrite": 0,
"axe": 5,
"kbd": 3,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 20,
"title": "// J-50 (map row 50, R1.50: in-app notifications; personal notification settings), written by the qa lane (24 Nov) as the"
},
{
"j": 53,
"lines": 158,
"alias": [],
"rows": [
"53"
],
"browser": 2,
"ui": 68,
"goto": 3,
"fetch": 1,
"role": 1,
"err": 0,
"recov": 0,
"data": 17,
"dbwrite": 0,
"axe": 11,
"kbd": 2,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 6,
"checks": 17,
"title": "// J-53 (map row 53, R1.53: \"Retainer with the regulator's 26 items; versioned until sent\"): the join-and-walk row. It adds"
},
{
"j": 54,
"lines": 274,
"alias": [],
"rows": [
"54"
],
"browser": 3,
"ui": 44,
"goto": 6,
"fetch": 2,
"role": 6,
"err": 4,
"recov": 0,
"data": 57,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 4,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 6,
"checks": 21,
"title": "// J-54 (map row 54, R1.54: \"E-signature with evidence; send any document for signature\"), written by the qa lane (22 Nov)"
},
{
"j": 55,
"lines": 285,
"alias": [],
"rows": [
"55"
],
"browser": 3,
"ui": 85,
"goto": 9,
"fetch": 4,
"role": 14,
"err": 19,
"recov": 1,
"data": 36,
"dbwrite": 0,
"axe": 9,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 33,
"title": "// J-55 (map row 55, R1.55: \"Withdraw, re-issue, decline, signed offline\"), written by the qa lane (22 Nov, Track B's qa"
},
{
"j": 56,
"lines": 206,
"alias": [],
"rows": [
"56"
],
"browser": 2,
"ui": 14,
"goto": 2,
"fetch": 2,
"role": 13,
"err": 8,
"recov": 0,
"data": 37,
"dbwrite": 0,
"axe": 1,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 10,
"checks": 17,
"title": "// J-56 (map row 56, R1.56: client invoices, tax by province, government-fee line): the join-and-walk for the row, over"
},
{
"j": 58,
"lines": 341,
"alias": [],
"rows": [
"58"
],
"browser": 4,
"ui": 23,
"goto": 3,
"fetch": 1,
"role": 31,
"err": 9,
"recov": 8,
"data": 82,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 5,
"checks": 25,
"title": "// J-58 (map row 58, R1.58: trust or operating on every payment; per-client ledger; \"to move\" list): the join-and-walk for"
},
{
"j": 59,
"lines": 111,
"alias": [],
"rows": [
"59"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 8,
"err": 7,
"recov": 0,
"data": 19,
"dbwrite": 0,
"axe": 3,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 0,
"checks": 15,
"title": "// J-59 (map row 59, R1.59: money arithmetic in integer cents with currency, tax rounded per line by one stated rule,"
},
{
"j": 60,
"lines": 262,
"alias": [],
"rows": [
"60"
],
"browser": 2,
"ui": 22,
"goto": 3,
"fetch": 3,
"role": 11,
"err": 10,
"recov": 0,
"data": 67,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 23,
"title": "// J-60 (map row 60, R1.60: a deposit request prepared on signature), written by the third qa lane (30 Nov) BEFORE the row's"
},
{
"j": 61,
"lines": 287,
"alias": [],
"rows": [
"61"
],
"browser": 3,
"ui": 52,
"goto": 9,
"fetch": 2,
"role": 13,
"err": 8,
"recov": 0,
"data": 25,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 9,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 8,
"checks": 20,
"title": "// J-61 (map row 61, R1.61: \"Sign and pay by single-use link\"), written by the qa lane (22 Nov) BEFORE its parts merge, so"
},
{
"j": 64,
"lines": 378,
"alias": [],
"rows": [
"64"
],
"browser": 5,
"ui": 70,
"goto": 4,
"fetch": 2,
"role": 35,
"err": 1,
"recov": 1,
"data": 31,
"dbwrite": 0,
"axe": 8,
"kbd": 4,
"sizes": 4,
"w400": 0,
"fake": 2,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 10,
"checks": 27,
"title": "// J-64 (map row 64, R1.64: \"Upload that resumes after a dropped connection\"): the join-and-walk for the row, by screens"
},
{
"j": 65,
"lines": 242,
"alias": [],
"rows": [
"65"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 2,
"role": 12,
"err": 1,
"recov": 10,
"data": 9,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 19,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 0,
"checks": 13,
"title": "// J-65 (map row 65, R1.65: private storage in Canada: firm-prefixed keys, versions, encryption): the join-and-walk for the"
},
{
"j": 67,
"lines": 182,
"alias": [],
"rows": [
"67"
],
"browser": 2,
"ui": 8,
"goto": 1,
"fetch": 1,
"role": 19,
"err": 3,
"recov": 0,
"data": 16,
"dbwrite": 0,
"axe": 13,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 4,
"perf": 0,
"ai": 0,
"checks": 18,
"title": "// J-67 (map row 67, R1.67: file-type check): CS-D1t's journey (brief build-lead-c-briefs/CS-D1t.md). The two case upload"
},
{
"j": 68,
"lines": 222,
"alias": [],
"rows": [
"68"
],
"browser": 2,
"ui": 33,
"goto": 4,
"fetch": 3,
"role": 4,
"err": 3,
"recov": 0,
"data": 18,
"dbwrite": 0,
"axe": 8,
"kbd": 4,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 1,
"checks": 13,
"title": "// J-68 (map row 68, R1.68: \"Preview for staff review\"), written by the qa lane (qa 10, 24 Nov) on CS-D5 part 2's head"
},
{
"j": 69,
"lines": 246,
"alias": [],
"rows": [
"68",
"69"
],
"browser": 2,
"ui": 27,
"goto": 1,
"fetch": 5,
"role": 8,
"err": 3,
"recov": 0,
"data": 33,
"dbwrite": 0,
"axe": 9,
"kbd": 3,
"sizes": 3,
"w400": 0,
"fake": 7,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 1,
"checks": 19,
"title": "// J-69 (map row 69, R1.69: \"Read log, fingerprint, keep-period reminder\"), written by the qa lane (23 Nov) BEFORE its"
},
{
"j": 70,
"lines": 302,
"alias": [],
"rows": [
"70"
],
"browser": 3,
"ui": 39,
"goto": 2,
"fetch": 2,
"role": 9,
"err": 19,
"recov": 3,
"data": 59,
"dbwrite": 0,
"axe": 7,
"kbd": 2,
"sizes": 4,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 3,
"perf": 0,
"ai": 17,
"checks": 21,
"title": "// J-70 (map row 70, R1.70: expiry, translation and notarisation flags), written by the qa lane (23 Nov) BEFORE its parts"
},
{
"j": 72,
"lines": 221,
"alias": [],
"rows": [
"72"
],
"browser": 2,
"ui": 22,
"goto": 3,
"fetch": 2,
"role": 3,
"err": 2,
"recov": 1,
"data": 65,
"dbwrite": 0,
"axe": 10,
"kbd": 4,
"sizes": 5,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 6,
"checks": 19,
"title": "// J-72 (map row 72, R1.72: a won prospect becomes one case with its applicants, representative and pinned release; brief"
},
{
"j": 74,
"lines": 248,
"alias": [],
"rows": [
"74"
],
"browser": 3,
"ui": 46,
"goto": 3,
"fetch": 1,
"role": 3,
"err": 0,
"recov": 1,
"data": 27,
"dbwrite": 0,
"axe": 9,
"kbd": 9,
"sizes": 2,
"w400": 0,
"fake": 9,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 1,
"checks": 25,
"title": "// J-74 (map row 74, R1.74: government and stage deadlines that remind, counted back over the firm's open days; P-728: it"
},
{
"j": 75,
"lines": 164,
"alias": [],
"rows": [
"75"
],
"browser": 2,
"ui": 55,
"goto": 8,
"fetch": 2,
"role": 4,
"err": 0,
"recov": 0,
"data": 27,
"dbwrite": 0,
"axe": 14,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 12,
"title": "// J-75 (map row 75, R1.75: \"My Tasks, Unassigned and handover on screen and API\"; shape screens/tk-tasks/shape-r175.md,"
},
{
"j": 76,
"lines": 225,
"alias": [],
"rows": [
"76"
],
"browser": 2,
"ui": 21,
"goto": 3,
"fetch": 1,
"role": 9,
"err": 0,
"recov": 0,
"data": 40,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 29,
"title": "// J-76 (map row 76, R1.76: \"Notes; one timeline per record\"), written by the qa lane (22 Nov) BEFORE its parts merge,"
},
{
"j": 77,
"lines": 314,
"alias": [],
"rows": [
"77"
],
"browser": 3,
"ui": 115,
"goto": 4,
"fetch": 2,
"role": 19,
"err": 1,
"recov": 0,
"data": 39,
"dbwrite": 0,
"axe": 5,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 3,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 0,
"checks": 44,
"title": "// J-77 (map row 77, R1.77: submission number and UCI; a case decided, withdrawn, closed and reopened with audit lines;"
},
{
"j": 79,
"lines": 121,
"alias": [],
"rows": [
"79"
],
"browser": 2,
"ui": 24,
"goto": 4,
"fetch": 2,
"role": 1,
"err": 0,
"recov": 0,
"data": 26,
"dbwrite": 0,
"axe": 5,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 1,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 9,
"title": "// J-79 (map row 79, R1.79: firm dashboards and reports), written with its last part, PF-R3 (#3864). It walks R1.79's"
},
{
"j": 85,
"lines": 228,
"alias": [],
"rows": [
"85"
],
"browser": 2,
"ui": 10,
"goto": 1,
"fetch": 2,
"role": 10,
"err": 4,
"recov": 0,
"data": 38,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 4,
"held": 8,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 21,
"title": "// J-85 (map row 85, R1.85: \"Data-request register with legal hold\"), written by the qa lane (22 Nov, Track B's qa lane,"
},
{
"j": 86,
"lines": 272,
"alias": [],
"rows": [
"86"
],
"browser": 3,
"ui": 18,
"goto": 2,
"fetch": 1,
"role": 11,
"err": 7,
"recov": 0,
"data": 52,
"dbwrite": 0,
"axe": 5,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 26,
"title": "// J-86 (map row 86, R1.86: \"Breach register with firm notices\"), written by the qa lane (23 Nov) while PF-21c is in"
},
{
"j": 87,
"lines": 168,
"alias": [],
"rows": [
"86",
"87"
],
"browser": 2,
"ui": 24,
"goto": 3,
"fetch": 1,
"role": 5,
"err": 1,
"recov": 0,
"data": 41,
"dbwrite": 0,
"axe": 6,
"kbd": 2,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 9,
"title": "// J-87 (map row 87, R1.87: our access to a firm's data, logged and shown to the firm), the acceptance journey written by the"
},
{
"j": 88,
"lines": 269,
"alias": [],
"rows": [
"88"
],
"browser": 2,
"ui": 52,
"goto": 3,
"fetch": 2,
"role": 8,
"err": 1,
"recov": 0,
"data": 70,
"dbwrite": 0,
"axe": 6,
"kbd": 7,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 8,
"checks": 5,
"title": "// J-88 (map row 88, R1.88: the firm reads its own audit log), the acceptance journey written by the qa lane (22 Nov, the tech"
},
{
"j": 89,
"lines": 172,
"alias": [],
"rows": [
"89",
"90"
],
"browser": 4,
"ui": 18,
"goto": 1,
"fetch": 2,
"role": 1,
"err": 4,
"recov": 9,
"data": 13,
"dbwrite": 0,
"axe": 8,
"kbd": 6,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 16,
"title": "// J-89 (map row 89, R1.89: the public pricing page), written by the qa lane (22 Nov) because no j_89 was on main. It"
},
{
"j": 90,
"lines": 229,
"alias": [],
"rows": [
"90"
],
"browser": 5,
"ui": 85,
"goto": 12,
"fetch": 1,
"role": 8,
"err": 6,
"recov": 0,
"data": 26,
"dbwrite": 0,
"axe": 9,
"kbd": 0,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 30,
"title": "// J-90 (map row 90, R1.90: self-serve sign-up, email check, trial with no card, private links, trial banners): the"
},
{
"j": 91,
"lines": 153,
"alias": [],
"rows": [
"91"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 4,
"role": 1,
"err": 4,
"recov": 0,
"data": 6,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 1,
"held": 1,
"strict": 0,
"perf": 0,
"ai": 1,
"checks": 12,
"title": "// J-91 (map row 91, R1.91: plans, change, cancel, invoices, card update, yearly plans, billing emails) on Stripe test"
},
{
"j": 92,
"lines": 236,
"alias": [],
"rows": [
"92"
],
"browser": 2,
"ui": 66,
"goto": 6,
"fetch": 1,
"role": 9,
"err": 7,
"recov": 1,
"data": 33,
"dbwrite": 0,
"axe": 10,
"kbd": 4,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 4,
"checks": 22,
"title": "// J-92 (map row 92, R1.92: firm profile, offices and time zones, licence-number check), written by the runtime lane (22 Nov, Lead 4's"
},
{
"j": 93,
"lines": 230,
"alias": [],
"rows": [
"87",
"93"
],
"browser": 3,
"ui": 28,
"goto": 5,
"fetch": 1,
"role": 17,
"err": 1,
"recov": 0,
"data": 24,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 26,
"title": "// J-93 (map row 93, R1.93: \"Our team's console; health per firm; support button\"), written by the qa lane (22 Nov)"
},
{
"j": 95,
"lines": 301,
"alias": [],
"rows": [
"95"
],
"browser": 2,
"ui": 78,
"goto": 8,
"fetch": 2,
"role": 9,
"err": 15,
"recov": 0,
"data": 21,
"dbwrite": 0,
"axe": 0,
"kbd": 1,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 24,
"title": "// J-95 (map row 95, R1.95: custom fields and saved views), written by the third qa lane (30 Nov) BEFORE the row's parts"
},
{
"j": 96,
"lines": 181,
"alias": [],
"rows": [
"96"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 14,
"err": 25,
"recov": 0,
"data": 40,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 0,
"checks": 21,
"title": "// J-96 (map row 96, R1.96: reversals, refunds, credit notes, payment plans, write-offs; design/briefs/R1.96-shape.md;"
},
{
"j": 98,
"lines": 166,
"alias": [],
"rows": [
"98"
],
"browser": 2,
"ui": 32,
"goto": 4,
"fetch": 2,
"role": 2,
"err": 3,
"recov": 0,
"data": 23,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 9,
"title": "// J-98 (map row 98, R1.98: corporate clients, employers, LMIA), written by the third qa lane (30 Nov) for the row's"
},
{
"j": 100,
"lines": 173,
"alias": [],
"rows": [
"100"
],
"browser": 3,
"ui": 55,
"goto": 4,
"fetch": 1,
"role": 6,
"err": 3,
"recov": 0,
"data": 25,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 0,
"checks": 27,
"title": "// J-100 (map row 100, R1.100: recorded acceptance of our terms, privacy notice and data agreement): the join-and-walk"
},
{
"j": 102,
"lines": 232,
"alias": [],
"rows": [
"102"
],
"browser": 2,
"ui": 26,
"goto": 3,
"fetch": 1,
"role": 3,
"err": 3,
"recov": 0,
"data": 19,
"dbwrite": 0,
"axe": 5,
"kbd": 3,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 13,
"checks": 19,
"title": "// J-102 (map row 102, R1.102: find a person or case by name, email or file number), written by the qa lane (22 Nov) ahead"
},
{
"j": 104,
"lines": 328,
"alias": [],
"rows": [
"104"
],
"browser": 2,
"ui": 44,
"goto": 2,
"fetch": 1,
"role": 11,
"err": 1,
"recov": 0,
"data": 30,
"dbwrite": 10,
"axe": 5,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 12,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 1,
"checks": 21,
"title": "// J-104 (map row 104, R1.104: a consultation agreement signed before the first consultation), written by the qa lane"
},
{
"j": 105,
"lines": 192,
"alias": [],
"rows": [
"105"
],
"browser": 2,
"ui": 13,
"goto": 3,
"fetch": 2,
"role": 16,
"err": 6,
"recov": 1,
"data": 57,
"dbwrite": 0,
"axe": 9,
"kbd": 0,
"sizes": 2,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 5,
"checks": 20,
"title": "// J-105 (map row 105, R1.105: keep periods; a leaving firm is closed, not deleted), written by the qa lane (Track B,"
},
{
"j": 106,
"lines": 120,
"alias": [],
"rows": [
"106"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 4,
"err": 1,
"recov": 0,
"data": 22,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 10,
"checks": 10,
"title": "// J-106 (map row 106, R1.106: pathway assessment AS-1, Express Entry and FSW scores), written by the qa lane (Track B,"
},
{
"j": 107,
"lines": 94,
"alias": [],
"rows": [
"107"
],
"browser": 0,
"ui": 0,
"goto": 0,
"fetch": 1,
"role": 2,
"err": 1,
"recov": 0,
"data": 14,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 0,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 0,
"perf": 0,
"ai": 10,
"checks": 9,
"title": "// J-107 (map row 107, R1.107: pathway assessment AS-2, five provincial streams, client copy), written by the R1.107"
},
{
"j": 108,
"lines": 174,
"alias": [],
"rows": [
"108"
],
"browser": 4,
"ui": 60,
"goto": 4,
"fetch": 2,
"role": 3,
"err": 7,
"recov": 2,
"data": 12,
"dbwrite": 9,
"axe": 0,
"kbd": 2,
"sizes": 3,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 4,
"checks": 16,
"title": "// J-108 (R1.108, the conflict-of-interest check before a person becomes a client; concept screens/FO-13s2-conflict, approved;"
},
{
"j": 109,
"lines": 193,
"alias": [],
"rows": [
"109"
],
"browser": 2,
"ui": 63,
"goto": 6,
"fetch": 2,
"role": 4,
"err": 4,
"recov": 0,
"data": 13,
"dbwrite": 2,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 3,
"checks": 27,
"title": "// J-109 (map row 109, the complaints record; R1.109): the join row's walk (rows rev 16.11 (b); brief J-rows.md \u00a7J-109"
},
{
"j": 110,
"lines": 173,
"alias": [],
"rows": [
"110"
],
"browser": 2,
"ui": 49,
"goto": 2,
"fetch": 2,
"role": 11,
"err": 4,
"recov": 0,
"data": 6,
"dbwrite": 2,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 2,
"checks": 17,
"title": "// J-110 (R1.110, the client identity check; brief lead-b-briefs/FO-13s.md Part B, P-728): the row's walk on an isolated"
},
{
"j": 111,
"lines": 197,
"alias": [],
"rows": [
"111"
],
"browser": 2,
"ui": 36,
"goto": 2,
"fetch": 1,
"role": 3,
"err": 2,
"recov": 0,
"data": 18,
"dbwrite": 0,
"axe": 6,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 2,
"perf": 0,
"ai": 2,
"checks": 15,
"title": "// J-111 (R1.111, client statement and period exports for the accountant; FO-7r parts 1-3, FO-7s5 #4403; Lead 16's brief"
},
{
"j": 113,
"lines": 134,
"alias": [],
"rows": [
"113"
],
"browser": 2,
"ui": 25,
"goto": 3,
"fetch": 1,
"role": 8,
"err": 1,
"recov": 7,
"data": 16,
"dbwrite": 0,
"axe": 0,
"kbd": 0,
"sizes": 1,
"w400": 0,
"fake": 0,
"held": 0,
"strict": 1,
"perf": 0,
"ai": 3,
"checks": 11,
"title": "// J-113 (map row 113, R1.113: platform-wide maintenance mode with a bilingual message), qa's gate A walk by screens,"
}
]```

## Depth signals (depth.json)
```json
{"28": {"personas": ["public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "79": {"personas": ["Owner", "Case Manager", "Case Officer/agent"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "108": {"personas": ["Owner", "Admin", "Case Manager", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": true}, "69": {"personas": ["Owner", "Case Officer/agent", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "38": {"personas": ["public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "49": {"personas": ["Owner", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "59": {"personas": ["second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "19": {"personas": ["Owner", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "48": {"personas": ["Owner", "client", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "6": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "Billing", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": true}, "58": {"personas": ["Owner", "client", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": true, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": false, "phone width": true}, "inject": true}, "29": {"personas": ["Owner", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "109": {"personas": ["Owner", "Case Manager"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "68": {"personas": ["second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "39": {"personas": ["Owner", "Case Officer/agent", "Billing", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "9": {"personas": ["public visitor"], "unhappy": {"wrong input": false, "no permission": false, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "32": {"personas": ["Owner", "Case Manager", "Case Officer/agent"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "102": {"personas": ["public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "90": {"personas": ["Owner", "client", "platform staff", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": true, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": true}, "inject": false}, "77": {"personas": ["Owner", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "26": {"personas": ["Owner", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "67": {"personas": ["client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "106": {"personas": ["Owner", "client"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "53": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": true}, "13": {"personas": ["Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "42": {"personas": ["Admin", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "85": {"personas": ["Owner", "platform staff", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "76": {"personas": ["Owner", "client", "public visitor", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": true}, "27": {"personas": ["Owner", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "37": {"personas": ["public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "95": {"personas": ["Owner", "Admin", "Case Manager", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "107": {"personas": ["client", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "113": {"personas": ["Owner", "client", "platform staff"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": true, "retry after failure": true, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "23": {"personas": ["Owner", "Admin", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": true}, "inject": false}, "72": {"personas": ["client", "public visitor", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "46": {"personas": ["Owner", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": true}, "inject": true}, "56": {"personas": ["public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": true, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "8": {"personas": ["Owner", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "33": {"personas": ["Owner", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "91": {"personas": [], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "41": {"personas": ["public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": true}, "10": {"personas": ["Owner", "public visitor", "platform staff"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "24": {"personas": ["Owner", "Admin", "client", "public visitor", "platform staff"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "75": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "client", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": false, "phone width": false}, "inject": true}, "86": {"personas": ["Owner", "Admin", "platform staff", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "104": {"personas": ["Owner", "Case Officer/agent", "Billing", "client", "public visitor"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "96": {"personas": ["Owner", "Case Officer/agent", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "65": {"personas": ["Owner", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": false}, "20": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "client", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "110": {"personas": ["Owner", "Case Officer/agent", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": false, "phone width": false}, "inject": true}, "45": {"personas": ["Owner", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": false}, "55": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": true, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": true}, "92": {"personas": ["Owner"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": true, "long / non-English text": true, "audit trail": true, "phone width": true}, "inject": true}, "100": {"personas": ["Owner"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "30": {"personas": ["Owner", "Case Officer/agent", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": true}, "61": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": true, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": false}, "inject": true}, "70": {"personas": ["Owner", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": true}, "21": {"personas": ["Owner", "client"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": true}, "inject": false}, "111": {"personas": ["Case Officer/agent", "Billing"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": true, "audit trail": true, "phone width": false}, "inject": true}, "54": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "client", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": true, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "93": {"personas": ["Owner", "platform staff", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "31": {"personas": ["Owner", "Case Officer/agent", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "60": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": true, "audit trail": true, "phone width": true}, "inject": true}, "74": {"personas": ["client", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "87": {"personas": ["Owner", "platform staff", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "105": {"personas": ["Owner", "Case Officer/agent"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "64": {"personas": ["Owner", "second firm"], "unhappy": {"wrong input": false, "no permission": true, "network error": true, "session expiry": true, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": true, "audit trail": false, "phone width": false}, "inject": false}, "35": {"personas": ["Owner", "Case Officer/agent"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": true, "audit trail": false, "phone width": true}, "inject": true}, "50": {"personas": ["Owner", "Case Officer/agent", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": true}, "inject": true}, "5": {"personas": ["Owner", "Admin", "Case Officer/agent"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": true, "retry after failure": true, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}, "88": {"personas": ["Owner", "Admin", "Case Manager", "Case Officer/agent", "Billing", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": true, "long / non-English text": false, "audit trail": true, "phone width": true}, "inject": false}, "98": {"personas": ["Owner", "Case Manager", "Case Officer/agent", "public visitor"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": true}, "89": {"personas": [], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": true, "reload/back": true, "double submit / two tabs": false, "long / non-English text": false, "audit trail": false, "phone width": true}, "inject": false}, "4": {"personas": ["Owner", "public visitor", "second firm"], "unhappy": {"wrong input": true, "no permission": true, "network error": false, "session expiry": false, "retry after failure": false, "reload/back": false, "double submit / two tabs": false, "long / non-English text": false, "audit trail": true, "phone width": false}, "inject": false}}```
