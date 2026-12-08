const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const key=/сч[её]т|акт|документ|договор|приложен|пакет|2026|отч[её]т/i;
const projects=[['Подмосковье','1pjeRxnxK5QY6XTR4ciLeWCGTn9th9vIP'],['Волжские краски','1_WWemTEBx3Pf_YW-Lh6PpMv9HBNJMCJQ'],['Феникс','1HAciq-yjaTDbA_y5E7Afkc63pfuCxzOI']];
(async()=>{
 await Promise.all(projects.map(async ([name,parent])=>{
  const f=await g.find('',{parent,pageSize:100});
  console.log(name, f.map(x=>[x.name,x.id,x.mimeType]));
  await Promise.all(f.filter(x=>x.mimeType.endsWith('.folder')&&key.test(x.name)).slice(0,4).map(async sub=>{
   const children=await g.find('',{parent:sub.id,pageSize:75});
   console.log(name,sub.name,children.filter(x=>x.modifiedTime>='2026-09-01'||x.mimeType.endsWith('.folder')).slice(0,23).map(x=>[x.name,x.id,x.mimeType]));
  }));
 }));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
