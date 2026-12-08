const fs = require('node:fs');
const { period } = require('D:/GPT Codex Redstar/Codex-config/redstar/skills/kontrol-oplat-tp/scripts/snapshot.cjs');
const s=JSON.parse(fs.readFileSync('work/.redstar-snapshots/payments.snapshot.json','utf8'));
const print = v => console.log(v.map(x => x ?? '').join(' | '));
console.log('REGISTRY');
for (const d of s.documents) print([d.tab,d.row,...[8,2,1,5,6,7,9,11,4].map(i=>d.values[i])]);
for (const [k,ss] of Object.entries(s.sources)) {
 if(k==='registry') continue;
 for(const t of ss.tabs) {
  print(['\n'+k,t.title,t.sheetId,t.gridRows]);
  t.values.forEach((v,i)=>{
   if (k.endsWith('Efficiency')) {
    if(i<9) print([i+1,...v.slice(0,12)]);
    else if(v[1] && (k==='seoEfficiency' || typeof v[2]==='number' && v[2]>0)) print([i+1,...v.slice(0,3),...(k==='seoEfficiency'?v.slice(7,9):[])]);
   } else if (i<3 || v.slice(0,12).some(x=>x!=='' && x!==false && x!==null)) print([i+1,...v.slice(0,12)]);
  });
 }
}
console.log('NO PERIOD recent');
for (const d of s.documentsWithoutPeriod) if (/^(декабрь|ноябрь)/i.test(d.tab)) print([d.tab,d.row,...d.values.slice(0,12)]);
