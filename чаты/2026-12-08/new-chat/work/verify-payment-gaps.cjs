const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const s=require('./.redstar-snapshots/payments.snapshot.json');
const topEnd={tp:[15,32],seo:[14,16]};
const q=(t,cols)=>"'"+t.title+"'!"+cols;
function color(x) {
 const f=x?.userEnteredFormat, c=f?.backgroundColorStyle?.rgbColor||f?.backgroundColor;
 return c ? '#'+['red','green','blue'].map(k=>Math.round((c[k]||0)*255).toString(16).padStart(2,'0')).join(''):'';
}
(async()=>{
 for(const key of ['tp','seo']){
  const tabs=s.sources[key].tabs;
  const ranges=tabs.map((t,i)=>q(t,key==='tp'?'A1:K58':'A1:M24'));
  const api=g.sheetsApi();
  const [values,response]=await Promise.all([
   g.readMany(s.ids[key],ranges,{unformatted:true}),
   api.spreadsheets.get({spreadsheetId:s.ids[key],ranges,fields:'sheets(properties(title),data(rowData(values(note,userEnteredFormat(backgroundColor,backgroundColorStyle)))))'}),
  ]);
  const styles=new Map(response.data.sheets.map(tab=>[tab.properties.title,tab.data[0].rowData]));
  for(const [i,t] of tabs.entries()){
   const top=values[i].slice(2,topEnd[key][i]);
   const missing=top.flatMap((r,j)=>{
    if(!r[0]||r[0]==='Хронос')return [];
    const f=styles.get(t.title)[j+2].values;
    return [[5,'счёт'],[7,'акт']].flatMap(([k,label])=>{
     if(r[k]!==''&&r[k]!==undefined)return [];
     if(k===5&&r[0]==='Полный привод')return [];
     if(color(f[k])!=='#f4cccc')throw new Error('Без отметки '+t.title+' '+r[0]+' '+label);
     return [[r[0],label]];
    });
   });
   const paid=values[i].filter(r=>r[0]&&typeof r[4]==='number').reduce((n,r)=>n+(r[0]==='Хронос'?0:r[4]),0);
   const separators=values[i].slice(topEnd[key][i],topEnd[key][i]+5).every(r=>!r[0]);
   if(!separators)throw new Error('Нарушена граница '+t.title);
   console.log(JSON.stringify({key,tab:t.title,gid:t.sheetId,paid,missing}));
  }
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
