const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
async function find() {
 for (const q of ['536','539','541','Печкина','Ветрален','Vetralen']) {
  const f = await g.find(q,{spreadsheetsOnly:false,pageSize:35});
  console.log(q, f.filter(x=>x.modifiedTime>='2026-11-18').slice(0,20).map(x=>[x.name,x.id,x.mimeType]));
 }
}
find().catch(e=>{console.error(e.message);process.exitCode=1;});
