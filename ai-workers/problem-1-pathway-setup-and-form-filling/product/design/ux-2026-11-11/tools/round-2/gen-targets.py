import json
S="<scratch>"
M={"4209309a-e0d5-4124-8d6d-6411204d35a6":"69e70fff-3af1-4321-9b91-e097afa75dbf","f229f9bf-76c4-432e-9ec5-ddfc04ce3532":"69e70fff-3af1-4321-9b91-e097afa75dbf",
"946345f6-5aa3-4636-be3b-aa0a851b4c24":"ba46221d-6c03-4040-81b1-80a611f56a62","2b7b48fa-4e96-440d-a7d1-407f5ce70994":"8b8d79d2-60db-4538-80b2-74da5a25e88d",
"35e55454-de41-44d3-81b8-2bf9027b75b7":"a799c623-010d-4e48-981b-da18b66f2c2d","58200d34-733e-4d35-a0c0-fff8f87f2cb4":"346fb99d-4150-4028-8b8c-27382da2ba1c",
"39424168-e33b-43f4-b40e-3b247509319d":"346fb99d-4150-4028-8b8c-27382da2ba1c","53465e1a-2e2d-4bde-b425-89903f3bd86e":"3b7b9dad-3e96-451c-9100-cfbb17dabc0d",
"6ba153fd-f3a4-4114-b52a-505338e43595":"64cd8ff0-a8bf-4e04-bf16-8eb523c89f69"}
out=[]
for f in ["six","story","extra","dialogs","finish"]:
  for t in json.load(open(f"{S}/t/{f}.json")):
    st=t.get("steps") or ""
    for a,b in M.items(): t["path"]=t["path"].replace(a,b); st=st.replace(a,b)
    if st: t["steps"]=st
    if t["id"]=="review-change": continue
    if t["id"]=="review-edition": t["base"]="http://localhost:4481"; t["path"]="/review/edition/d8f9b443-a5e9-4c0b-ad1d-364a3b0d6452"
    if t["id"]=="representative-review-round1": t["path"]="/cases/346fb99d-4150-4028-8b8c-27382da2ba1c/representative-review/96328a97-0e23-4fd6-8f99-9851f7bc8f57?filing=8b9e4137-85eb-4605-b77a-5199376f3d64"
    out.append(t)
json.dump(out,open(f"{S}/t/r2-old.json","w"),indent=0)
R=f"{S}/tokR.4482"; O=f"{S}/tokOps.4482"; B="http://localhost:4482"
new=[("sign-in","/sign-in","user-A",None,"Sign-in page (simulated people)"),("start","/start","user-A",None,"Starting points"),
("home","/home","user-R",R,"Firm home (Release 1 screens)"),("tasks","/tasks","user-R",R,"My tasks"),("account","/account","user-R",R,"My account"),
("account-availability","/account/availability","user-R",R,"Availability"),("account-notifications","/account/notifications","user-R",R,"Notifications"),("account-licence","/account/licence","user-R",R,"My licence"),
("clients","/clients","user-R",R,"Clients list"),("client-record","/clients/ea648a05-2152-4bd7-a417-008dba78fb59","user-R",R,"A client's record"),
("fo-leads","/front-office/leads","user-R",R,"Leads"),("fo-pipeline","/front-office/pipeline","user-R",R,"Prospects pipeline"),("fo-bookings","/front-office/bookings","user-R",R,"Bookings calendar"),
("fo-duplicates","/front-office/duplicates","user-R",R,"Possible duplicates"),("fo-set-booking-types","/front-office/settings/booking-types","user-R",R,"Booking types settings"),
("fo-set-retainers","/front-office/settings/retainer-templates","user-R",R,"Retainer templates"),("fo-set-timings","/front-office/settings/timings","user-R",R,"Timings"),("fo-set-web-form","/front-office/settings/web-form","user-R",R,"Web form settings"),
("money-invoices","/money/invoices","user-R",R,"Invoices"),("money-payments","/money/payments","user-R",R,"Payments"),("money-trust","/money/trust","user-R",R,"Trust account"),("money-to-move","/money/to-move","user-R",R,"Money to move"),("money-exports","/money/exports","user-R",R,"Exports"),("money-getting-paid","/money/settings/getting-paid","user-R",R,"Getting paid settings"),
("pf-team","/platform/team","user-R",R,"Team"),("pf-licences","/platform/licences","user-R",R,"Licences"),("pf-security","/platform/security","user-R",R,"Firm security"),("pf-terms","/platform/terms","user-R",R,"Terms"),
("pf-complaints","/platform/complaints","user-R",R,"Complaints"),("pf-firm-profile","/platform/firm-profile","user-R",R,"Firm profile"),("pf-offices","/platform/offices","user-R",R,"Offices"),("pf-branding","/platform/branding","user-R",R,"Branding"),
("pf-custom-fields","/platform/custom-fields","user-R",R,"Custom fields"),("pf-templates","/platform/templates","user-R",R,"Message templates"),("pf-template","/platform/templates/sales.lead.follow_up","user-R",R,"A message template"),
("pf-import","/platform/import","user-R",R,"Import"),("pf-reports","/platform/reports","user-R",R,"Reports"),("pf-support","/platform/support","user-R",R,"Support"),("pf-activity-log","/platform/activity-log","user-R",R,"Firm activity log"),("pf-advanced","/platform/advanced","user-R",R,"Advanced"),
("billing","/settings/billing","user-R",R,"Billing"),("pricing","/pricing","user-R",None,"Pricing (public)"),("sign-up","/sign-up","user-R",None,"Sign up (public)"),
("book","/book/sample-firm","user-R",None,"Public booking page"),("book-type","/book/sample-firm/sample-free-consultation","user-R",None,"Public booking, one type"),("legal-terms","/legal/terms","user-R",None,"Legal terms (public)"),
("staff-signin-card","/platform/team","user-R",None,"Firm page with no session (sign-in card)"),
("cases-client-portal","/cases/clients/user-P","user-P",None,"Client portal home (Client A)"),("client-link--new","/link","user-P",None,"Client link page")]
nt=[]
for i,p,a,tok,l in new:
  t={"id":i,"base":B,"path":p,"actor":a,"label":l}
  if tok: t["token"]=tok
  nt.append(t)
for p in ["/system","/system/firms","/system/staff","/system/support","/system/banner","/system/security","/system/maintenance","/system/privacy/requests","/system/privacy/breaches","/system/privacy/holds","/system/integrations","/system/analytics","/system/templates"]:
  nt.append({"id":"console"+(p[7:].replace("/","-") or "-home"),"base":B,"path":p,"actor":"user-A","token":O,"tokenKey":"xr-system-session","label":"Console "+p})
json.dump(nt,open(f"{S}/t/r2-new.json","w"),indent=0)
print(len(out),len(nt))
