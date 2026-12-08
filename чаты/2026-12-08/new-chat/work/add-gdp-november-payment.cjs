const fs=require('node:fs');
const assert=require('node:assert/strict');
const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const id='1_Mc45LEXX-XGrsU74Iz4fzfNgRbigCMeovm_g3SOkkU';
const registryId='1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM';
const sheetId=916042625;
const fields='sheets(properties(sheetId,title),data(startRow,rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
const bgFields='userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const title='Ноябрь 26';
const name='ООО ГУД ДИСТРИБЬЮШН ПАРТНЕРС';
const period=/^ноябрь\s*['’]?\s*(2026|26)$/i;
function bg(cell){
 const f=cell?.userEnteredFormat;
 const rgb=f?.backgroundColorStyle?.rgbColor||f?.backgroundColor;
 return rgb?'#'+['red','green','blue'].map(k=>Math.round((rgb[k]??0)*255).toString(16).padStart(2,'0')).join(''):'';
}
function patch(row,col,cell,mask){
 return {updateCells:{start:{sheetId,rowIndex:row-1,columnIndex:col},rows:[{values:[cell]}],fields:mask}};
}
async function loadGrid(range){
 const reply=await g.sheetsApi().spreadsheets.get({spreadsheetId:id,ranges:[range],fields});
 const tab=reply.data.sheets[0];
 assert.equal(tab.properties.sheetId,sheetId);
 return tab.data[0].rowData[0].values;
}
const rowData=(r,n=11)=>Array.from({length:n},(_,i)=>r?.[i]??'');
(async()=>{
 const [documents,values]=await Promise.all([
   g.readMany(registryId,["'Ноябрь 2026'!A:N","'Декабрь 2026'!A:N"],{unformatted:true}),
   g.read(id,"'Ноябрь 26'!A:K",{unformatted:true})
 ]);
 const docs=documents.flatMap((rows,i)=>rows.map((r,j)=>({tab:i===0?'Ноябрь 2026':'Декабрь 2026',row:j+1,r}))).filter(x=>period.test(String(x.r[8]||'').trim()));
 const matched=docs.filter(x=>x.r[4]===name&&x.r[5]==='GDP'&&x.r[6]==='Техпод');
 assert.equal(matched.length,2);
 const inv=matched.find(x=>/^(счет|счёт)$/i.test(x.r[1])&&/постоплата/i.test(x.r[7]));
 const act=matched.find(x=>/^акт$/i.test(x.r[1]));
 assert(inv&&act);
 assert.equal(inv.r[9],act.r[9]);
 assert(inv.r[11]&&act.r[11]);
 for(const x of [inv,act])assert(!docs.some(y=>y.r[1]===x.r[1]&&y.r[11]===x.r[11]&&y.r[4]!==name),'Конфликт номера');
 const matches=values.map((r,i)=>r[0]==='GDP'?i+1:null).filter(Boolean);
 assert.equal(matches.length,1);
 const row=matches[0];
 const range="'"+title+"'!A"+row+':K'+row;
 const [current,format]=await Promise.all([g.read(id,range,{unformatted:true}),loadGrid(range)]);
 const before=rowData(current[0]);
 assert.deepEqual(before,rowData(values[row-1]));
 assert.equal(before[3],'Постоплата');
 const targets=[[4,inv.r[9]],[5,String(inv.r[11])],[7,String(act.r[11])]];
 fs.writeFileSync('work/.redstar-snapshots/gdp-nov-payment-backup.snapshot.json',JSON.stringify({row,before,format,matched}));
 const requests=[];
 for(const [col,expected] of targets){
  assert(before[col]===''||String(before[col])===String(expected),'В контроле другой документ или сумма');
  const fill=['#fce8e6','#f4cccc'].includes(bg(format[col]));
  const userEnteredValue=typeof expected==='number'?{numberValue:expected}:{stringValue:expected};
  if(before[col]!==expected||fill)requests.push(patch(row,col,{userEnteredValue},'userEnteredValue'+(fill?','+bgFields:'')));
 }
 const oldNote=format[0].note;
 if(oldNote&&/В эффективности есть часы\. Счёт за ноябрь 2026 в реестре не найден/.test(oldNote)){
  requests.push(patch(row,0,{},'note'));
 }
 if(requests.length)await g.batch(id,requests);
 const [checked,checkedFormat]=await Promise.all([g.read(id,range,{unformatted:true}),loadGrid(range)]);
 const expected=before.slice();
 for(const [col,value] of targets){
  expected[col]=value;
  assert(!['#fce8e6','#f4cccc'].includes(bg(checkedFormat[col])));
 }
 assert.deepEqual(rowData(checked[0]),expected);
 assert(!/Счёт за ноябрь 2026 в реестре не найден/.test(checkedFormat[0].note||''));
 console.log(JSON.stringify({row,amount:expected[4],invoice:expected[5],act:expected[7],source:matched.map(({tab,row})=>[tab,row]),updated:requests.length>0}));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
