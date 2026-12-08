const s=require('./.redstar-snapshots/payments.snapshot.json');
for(const k of ['tp','seo'])for(const t of s.sources[k].tabs){
 console.log(k,t.title,t.values.map((r,i)=>[i+1, r.slice(k==='tp'?11:12)]).filter(([i,r])=>r.some(x=>x!==''&&x!==false)).map(([i,r])=>[i,r.map(x=>typeof x==='string'?x.slice(0,95):x)]).slice(0,35));
}
