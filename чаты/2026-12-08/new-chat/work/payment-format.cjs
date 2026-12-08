const fs=require('node:fs');
const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const s=JSON.parse(fs.readFileSync('work/.redstar-snapshots/payments.snapshot.json','utf8'));
const ends={tp:[54,57],seo:[22,23]};
const range=(t,start,end)=>"'"+t.title+"'!A"+start+":"+(t.title.endsWith(' 26') ? 'K' : 'M')+end;
const mask='sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle),effectiveFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
async function grid(id,ranges) {
 const req={spreadsheetId:id,ranges,fields:mask};
 const api=g.sheetsApi();
 try{return (await api.spreadsheets.get(req)).data;}
 catch(e){if(![403,404].includes(Number(e.code)))throw e;const auth=g.getUserAuth();if(!auth)throw e;return (await g.sheetsApi(auth).spreadsheets.get(req)).data;}
}
function format(cell) {
 const f=cell?.userEnteredFormat||{},e=cell?.effectiveFormat||{};
 const rgb=f.backgroundColorStyle?.rgbColor||f.backgroundColor||e.backgroundColorStyle?.rgbColor||e.backgroundColor;
 return rgb ? '#'+['red','green','blue'].map(k=>Math.round((rgb[k]||0)*255).toString(16).padStart(2,'0')).join(''):'';
}
(async()=>{
 await Promise.all(['tp','seo'].map(async k=>{
  const ranges=s.sources[k].tabs.map((t,i)=>range(t,1,ends[k][i]));
  const f=await grid(s.ids[k],ranges);
  fs.writeFileSync('work/.redstar-snapshots/'+k+'-format.snapshot.json',JSON.stringify(f));
  for(const tab of f.sheets){
   console.log(k,tab.properties.title);
   const v=tab.data[0]?.rowData||[];
   for(const [i,r] of v.entries()){
    if(i<2)continue;
    const c=r.values||[],p=c[0]?.userEnteredValue?.stringValue;
    const statuses=[0,3,4,5,7].map(j=>[j,format(c[j]),c[j]?.note]).filter(x=>x[2]|| x[1]&&!['#ffffff'].includes(x[1]));
    const allNotes=c.flatMap((x,j)=>x.note&&![0,3,4,5,7].includes(j)?[[j,x.note]]:[]);
    if(p||statuses.length||allNotes.length)console.log(i+1,p||'',c[3]?.userEnteredValue?.stringValue||'',JSON.stringify(statuses),JSON.stringify(allNotes));
   }
  }
 }));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
