const s=require('./.redstar-snapshots/payments.snapshot.json');
const nov=k=>s.sources[k].tabs.find(t=>t.title.startsWith('Ноябрь'));
const normalize=x=>String(x).trim().toLowerCase().replace(/ё/g,'е');
const aliases={
 tp:{'Арвато':'Арвато (шелл)','Заповедная Поляна':'Заповедная Поляна (ЗП)','Планетарий':'Планетарий ТП','Волковский театр':'Волковский ТП (42)','Музей истории Ярославля':'Музей истории','Стоматология Подмосковье':'Подмосковье (ТП)','Станки Трейд':'Станки Трейд (ТП и аудит)','Победоносцев-Экогород':'Экогород','Нефть':'Нефть НПО','Нордберг':'Рустехника'},
 seo:{'Победоносцев - Экогород':'Экогород','Цмик сео':'ЦМИК'}
};
for(const key of ['tp','seo']){
 const project=nov(key+'Efficiency').values.slice(key==='tp'?2:4,key==='tp'?50:17).filter(r=>r[1]);
 const control=new Set(nov(key).values.slice(2).filter(r=>r[0]).map(r=>normalize(r[0])));
 const missing=project.filter(r=>!control.has(normalize(aliases[key][r[1]]||r[1])));
 console.log(key,JSON.stringify({projects:project.length,withHours:project.filter(r=>r[2]>0).length,missing:missing.map(r=>[r[1],r[2]])}));
}
