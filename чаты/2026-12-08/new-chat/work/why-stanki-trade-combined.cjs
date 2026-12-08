const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const scope=[
 ['Контроль ТП','1_Mc45LEXX-XGrsU74Iz4fzfNgRbigCMeovm_g3SOkkU',["'Ноябрь 26'!A:K","'Октябрь 26'!A:K"]],
 ['Реестр','1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM',["'Декабрь 2026'!A:N","'Ноябрь 2026'!A:N"]],
 ['Эффективность','18v26yGaU-Za30XoVpO_b0DXIxfYoJBRfJW5pQzqjbDs',["'Ноябрь 2026'!A10:F12","'Ноябрь 2026'!A60:F65"]]
];
(async()=>{
 await Promise.all(scope.map(async ([name,id,ranges])=>{
  const [values,tabs]=await Promise.all([g.readMany(id,ranges,{unformatted:true}),g.tabs(id)]);
  for(const [j,range] of ranges.entries()){
   const title=range.split("'")[1];
   const offset=Number(range.match(/!A(\d+)/)?.[1]||1);
   const rows=values[j].map((r,i)=>[i+offset,r]).filter(([,r])=>name==='Эффективность'||/станки\s*трейд/i.test(r.slice(0,name==='Реестр'?7:2).join(' '))).filter(([,r])=>r.length);
   console.log(JSON.stringify({name,range,gid:tabs.tabs.find(t=>t.title===title)?.sheetId,rows}));
  }
 }));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
