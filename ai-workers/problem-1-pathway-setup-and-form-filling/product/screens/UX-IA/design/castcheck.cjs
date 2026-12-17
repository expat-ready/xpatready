// Loads screens.html, reads every screen's text, asserts each cast name (README §2) only appears where its state allows.
const { chromium } = require('playwright');const path=require('path');
const F='file://'+path.resolve(process.argv[2]);
const LEADS=['Mateo Silva','Yusuf Demir','Hana Sato','Kwame Boateng','Lucas Moreau','Grace Adeyemi','Ravi Iyer','Elena Petrova'];
const OPENP=['Amira Haddad','Jonas Weber','Omar Khalil','Fatima Noor','Sara Haile','Diego Alvarez','Leila Rahimi','Tobias Lang','Mei Watanabe','Okafor','Ivan Kovac','Carmen Ruiz','Hugo Martin'];
const WON=['Priya Raman','Raman family','Wei Ling Tan','Kofi Asante','Ana Costa','Liam Byrne','Zara Ahmed'];
const IMPORTED=['Chen family','Rohan Patel','Sofia Lindqvist'];
const COMPANIES=['Northline','Harbourview','Lakeshore','Bayview'];
const isCase=k=>k==='cases'||k.startsWith('case');
const isClient=k=>k==='clients'||k==='client';
const isMoney=k=>k.startsWith('money')||k==='pay';
const isProsp=k=>['prospects','prospect','retainer','sign'].includes(k);
const isLead=k=>k==='leads'||k==='lead';
const RULES=[
 ['lead',LEADS,k=>isProsp(k)||isCase(k)||isClient(k)||isMoney(k)||k.startsWith('employer')||k==='reports'||k.startsWith('complaint')],
 ['open prospect',OPENP,k=>isLead(k)||isCase(k)||isClient(k)||isMoney(k)||k.startsWith('employer')||k==='reports'||k.startsWith('complaint')],
 ['won client',WON,k=>isLead(k)],
 ['imported client',IMPORTED,k=>isLead(k)||isProsp(k)],
 ['company',COMPANIES,k=>isLead(k)||isProsp(k)],
];
const BANNED=['Sample','Arjun Patel','C-2026-00001','CL-00001 ','R705','R712','Unmatched email ','vs November','Retainer signed <','Trust and legal','Book biometrics for the children','30 days</'];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto(F+'?s=index');const keys=await p.$$eval('li a',a=>a.map(x=>x.textContent));
let fails=[],checks=0;
// dialog-* and message-* screens are judged as their parent screen (screens.html's PARENT map); the workspace tab row lists the
// user's open records (any state), so its labels are left out of the cast rules but still go through the banned-word check.
const PARENT=await p.evaluate(()=>typeof PARENT==='object'?PARENT:{});
for(const k of keys){if(/^(dialog|message)-/.test(k)&&!PARENT[k])fails.push('no parent screen for '+k);}
for(const k of keys){await p.goto(F+'?s='+k);const t=await p.$eval('#app',e=>{const c=e.cloneNode(true);c.querySelectorAll('.tabrow').forEach(x=>x.remove());document.body.appendChild(c);const s=c.innerText;c.remove();return s.replace(/Mockup · UX-IA.*$/m,'')});const h=await p.$eval('#app',e=>e.innerHTML);
 const rk=PARENT[k]||k;
 for(const [cat,names,forbid] of RULES)for(const n of names){checks++;if(forbid(rk)&&t.includes(n))fails.push(`${cat} "${n}" on ${k}${rk!==k?' (as '+rk+')':''}`);}
 for(const w of BANNED){checks++;if((t+h).includes(w))fails.push(`banned "${w}" on ${k}`);}
 if(/Unmatched email(?!s)/.test(t)){fails.push('singular Unmatched email on '+k);}
}
console.log(`${keys.length} screens, ${checks} checks, ${fails.length} failures`);fails.forEach(f=>console.log('FAIL',f));await b.close();process.exit(fails.length?1:0);})();
