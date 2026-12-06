import { createRequire } from "module"; const require = createRequire(import.meta.url);
const { chromium } = require("playwright"); const fs=require("fs");
const base="http://localhost:4482/cases/3b7b9dad-3e96-451c-9100-cfbb17dabc0d/questionnaire";
const b=await chromium.launch(); const c=await b.newContext({viewport:{width:375,height:812}});
await c.addInitScript(()=>localStorage.setItem("xr-actor","user-P")); const p=await c.newPage();
const out=[];
for(let i=1;i<=90;i++){ await p.goto(base+"?part="+i,{waitUntil:"networkidle"}); await p.waitForTimeout(200);
 const r=await p.evaluate(()=>{const vis=e=>{const q=e.getBoundingClientRect();return q.width>0&&q.height>0};
  const main=document.querySelector("main")||document.body;
  const inputs=[...main.querySelectorAll("input,select,textarea")].filter(e=>vis(e)&&e.type!=="hidden");
  const groups=new Set(inputs.map(e=>e.type==="radio"?"r:"+e.name:e.id||Math.random()));
  const h=[...main.querySelectorAll("h1,h2")].map(x=>x.innerText.trim()).slice(0,3);
  const labels=[...main.querySelectorAll("label,legend")].map(l=>l.innerText.trim()).filter(Boolean);
  return {h, boxes:groups.size, words:(main.innerText.match(/\S+/g)||[]).length, height:document.documentElement.scrollHeight, labels:labels.slice(0,60)}});
 if(!r.h.join(" ").includes("Part")&&!r.h.join("").length) break;
 out.push({part:i,...r}); }
fs.writeFileSync(process.argv[2],JSON.stringify(out,null,1));
console.log(out.length, "parts; boxes", out.reduce((a,x)=>a+x.boxes,0), "max", Math.max(...out.map(x=>x.boxes)), ">5:", out.filter(x=>x.boxes>5).length, "words", out.reduce((a,x)=>a+x.words,0));
await b.close();
