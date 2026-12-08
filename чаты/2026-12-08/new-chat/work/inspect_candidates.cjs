const fs=require('node:fs');const s=JSON.parse(fs.readFileSync('work/.redstar-snapshots/payments.snapshot.json','utf8'));
const pick=/подмосковье|феникс|волжские краски|ветрален|ветрален|vetralen|полный привод/i;
for(const t of s.sources.registry.tabs){
 if(!/2026/.test(t.title))continue;
 for(let i=0;i<t.values.length;i++){
  const v=t.values[i];
  if(!pick.test(v[5]))continue;
  if(!/октябрь|ноябрь|декабрь/i.test(v[8]) && !/ветрален|vetralen|полный привод/i.test(v[5]))continue;
  console.log(t.title,i+1,JSON.stringify(v));
 }
}
for(const k of ['tp','seo']){
 for(const t of s.sources[k].tabs){
  console.log(k,t.title,t.values.map((r,i)=>[i+1,r.slice(0,12)]).filter(([i,r])=>pick.test(r[0])));
 }
}
