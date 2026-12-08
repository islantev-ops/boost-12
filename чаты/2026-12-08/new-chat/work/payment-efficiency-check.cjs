const s=require('./.redstar-snapshots/payments.snapshot.json');
const read = k => s.sources[k].tabs.map(t=>[t.title,t.values.map((r,i)=>[i+1,r]).filter(([i,r])=>i<63&&r[1]).map(([i,r])=>[i,...r.slice(0,3)])]);
console.log(JSON.stringify(read('tpEfficiency')));
for (const k of ['tp','seo']) for (const t of s.sources[k].tabs) {
 console.log(k,t.title,t.values.slice(2,32).filter(r=>r[0]).map(r=>[r[0],r[3],r[4],r[5],r[7]]));
}
