const s=require('./.redstar-snapshots/payments.snapshot.json');
const pattern=/\bGDP\b|джи\s+ди\s+пи|дистрибьюшн/i;
for(const t of s.sources.registry.tabs){
 if(['Ноябрь 2026','Декабрь 2026'].includes(t.title))console.log('tab',t.title,t.sheetId);
 t.values.forEach((v,i)=>{
  if(pattern.test(v.slice(3,8).join(' '))&&/^(ноябрь|октябрь|декабрь)\s*['’]?\s*(2026|26)$/i.test(String(v[8]||'').trim())){
   console.log(JSON.stringify([t.title,i+1,v[1],v[5],v[8],v[11]]));
  }
 });
}
