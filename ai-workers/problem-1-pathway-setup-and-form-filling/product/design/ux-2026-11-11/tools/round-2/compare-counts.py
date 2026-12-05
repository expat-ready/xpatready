import yaml,json,glob,os,sys
INV="/home/user/xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/product/design/ux-2026-11-11/inventory"
S="<scratch>"
new={}
for f in glob.glob(S+"/out/*/crawl-*.json"):
  for r in json.load(open(f)):
    for st in r["states"]:
      new[(r["id"],st["state"],r["width"])]=(st["counts"],len(st["axe"]),r["load_ms"],st["title"],[a["id"]+":"+str(a["impact"]) for a in st["axe"]])
keys=["words_on_page","words_first_view","primary_buttons","type_size_count","actions","fields","sideways_scroll_px","page_height_px","small_targets","raw_keys"]
for id_ in sorted({k[0] for k in new}):
  p=f"{INV}/{id_}.yaml"
  old=yaml.safe_load(open(p))["counts"] if os.path.exists(p) else {}
  for w in (1440,375):
    n=new.get((id_,"default",w))
    if not n: continue
    o=old.get(f"default@{w}",{})
    row=[f"{k}={o.get(k,'-')}->{n[0].get(k)}" for k in keys]
    print(id_,w,"axe",n[1],n[4][:2],"load",n[2],"|"," ".join(row)[:600])
