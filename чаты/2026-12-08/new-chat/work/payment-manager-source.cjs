const fs = require('node:fs');
const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const scope = [
 ['Настя','1C7NJC4ZaI9S78v4haQiCrnSyLTmw7G3kr0ZEeiFOqQ0',['Общая сводка','Феникс','Феникс (SEO)','Подмосковье','Подмосковье (SEO)']],
 ['Наташа','1UD9ls8H8n9aNUzy-LceX53u8wB9CEPzOmUw0hZ9QrBE',['Общая сводка','Волжские краски','Волжские краски (SEO)','ЯрКремль','ПС Консалтинг']]
];
const relevant = /сч[её]т|акт|предопл|постопл|ветрален|ветрален|vetralen|наш.?[а-я]*.*задач|93800|32760|207000|69800|99800/i;
(async()=>{
 await Promise.all(scope.map(async ([name,id,tabNames])=>{
  const chunks=await g.readMany(id,tabNames.map(t=>"'"+t+"'!A1:AA147"),{unformatted:true});
  for(const [j,tab] of tabNames.entries()){
   console.log(name,tab);
   const v=chunks[j]||[];
   for(const [i,row] of v.entries()){
    if(!row.some(x=>x!==''))continue;
    const compact=row.map((x,k)=>[k,x]).filter(([k,x])=>x!=='' && (tab==='Общая сводка' || relevant.test(x))).map(([k,x])=>String.fromCharCode(65+k)+'='+x).join(' | ');
    if(!compact || (tab==='Общая сводка' && !/Волжски|Подмосковье|Феникс|Ветрален|Проекты|ПС Консалтинг|ЯрКремль/.test(compact)))continue;
    console.log(i+1,compact);
   }
  }
 }));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
