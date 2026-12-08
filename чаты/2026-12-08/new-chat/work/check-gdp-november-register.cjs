const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const id='1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM';
const months=['Ноябрь 2026','Декабрь 2026'];
const needle=/\b(?:GDP|G[.\s]D[.\s]P)\b|(?:гуд|good)[\s\W_]*(?:дистриб|distrib)|дистриб[ьъю]+шн[\s\W_]*партнер/i;
(async()=>{
 const data=await g.readMany(id,months.map(t=>"'"+t+"'!A:N"),{unformatted:true});
 for(const [i,t] of months.entries()){
  const rows=data[i];
  const found=rows.map((r,j)=>[j+1,r]).filter(([,r])=>needle.test(r.slice(3,10).join(' '))).map(([j,r])=>({row:j,type:r[1],manager:r[2],company:r[4],project:r[5],unit:r[6],service:r[7],period:r[8],amount:r[9],number:r[11]}));
  console.log(JSON.stringify({tab:t,rows:rows.length,found}));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
