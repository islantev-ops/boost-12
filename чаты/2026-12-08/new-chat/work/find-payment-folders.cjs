const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
async function find() {
 const plan=[['Vetralen',{parent:'1PfhSoZmPzRa1Oru8oYmw4vcPyUxR8M5H'}],['Подмосковье',{}],['Волжские краски',{}],['Феникс',{}]];
 await Promise.all(plan.map(async ([name,o])=>{
  const f=await g.find(o.parent?'':name,{...o,spreadsheetsOnly:false,pageSize:100});
  console.log(name, f.filter(x=>o.parent||x.mimeType.endsWith('.folder')).slice(0,20).map(x=>[x.name,x.id,x.mimeType]));
 }));
}
find().catch(e=>{console.error(e.message);process.exitCode=1;});
