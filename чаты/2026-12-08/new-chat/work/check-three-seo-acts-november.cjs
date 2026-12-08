const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const id='1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM';
const titles=['Ноябрь 2026','Декабрь 2026'];
const patterns={
 'Навиком':/нави[\s-]*ком/i,
 'Полярик':/поляр[иы]к|ка[сз]мын/i,
 'Полный привод':/полн[а-я]*[\s-]*привод|джип[\s-]*плюс/i,
};
(async()=>{
 const lists=await g.readMany(id,titles.map(t=>"'"+t+"'!A:N"),{unformatted:true});
 for(const [j,rows] of lists.entries()){
  const out=[];
  for(const [i,r] of rows.entries()){
   const key=Object.keys(patterns).find(k=>patterns[k].test(r.slice(3,8).join(' ')));
   if(!key)continue;
   out.push({name:key,row:i+1,type:r[1],client:r[4],project:r[5],unit:r[6],service:r[7],period:r[8],amount:r[9],number:r[11]});
  }
  console.log(JSON.stringify({tab:titles[j],searchedRows:rows.length,matches:out}));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
