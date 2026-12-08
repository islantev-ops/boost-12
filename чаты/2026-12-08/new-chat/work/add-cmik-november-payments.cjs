const fs=require('node:fs');
const assert=require('node:assert/strict');
const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const registry='1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM';
const scopes=[
 {key:'tp',unit:'техпод',id:'1_Mc45LEXX-XGrsU74Iz4fzfNgRbigCMeovm_g3SOkkU',gid:916042625,tab:'Ноябрь 26',type:'По факту',end:'K',width:11},
 {key:'seo',unit:'сео',id:'1lFH0VwRQn9bOVBI1X1xpTYFTlRgqsXBm4k5SjYUz1aU',gid:377874795,tab:'Ноябрь 2026',type:'Постоплата',end:'M',width:13},
];
const fields='sheets(properties(sheetId,title),data(rowData(values(userEnteredValue,note,dataValidation,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
const bgFields='userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const docGap=new Set(['#fce8e6','#f4cccc']);
const staleNote=/В эффективности есть часы\. Счёт за ноябрь 2026 в реестре не найден/;
const normal=s=>String(s??'').trim().toLowerCase();
const company=s=>normal(s).replace('общество с ограниченной ответственностью','ооо').replace(/[«»"\s]/g,'');
const rowData=(r,n)=>Array.from({length:n},(_,i)=>r?.[i]??'');
const quote=t=>"'"+t+"'!";
function background(cell){
 const f=cell?.userEnteredFormat;
 const rgb=f?.backgroundColorStyle?.rgbColor||f?.backgroundColor;
 return rgb?'#'+['red','green','blue'].map(k=>Math.round((rgb[k]??0)*255).toString(16).padStart(2,'0')).join(''):'';
}
function patch(gid,row,col,cell,mask){
 return {updateCells:{start:{sheetId:gid,rowIndex:row-1,columnIndex:col},rows:[{values:[cell]}],fields:mask}};
}
async function loadGrid(scope,range){
 const reply=await g.sheetsApi().spreadsheets.get({spreadsheetId:scope.id,ranges:[range],fields});
 const tab=reply.data.sheets[0];
 assert.equal(tab.properties.sheetId,scope.gid);
 return tab.data[0].rowData[0].values;
}
function findDocuments(all,unit){
 const matches=all.filter(x=>normal(x.r[5])==='цмик'&&normal(x.r[6])===unit);
 assert.equal(matches.length,2,'Нет однозначной пары документов '+unit);
 const inv=matches.find(x=>/^(счет|счёт)$/i.test(x.r[1]));
 const act=matches.find(x=>/^акт$/i.test(x.r[1]));
 assert(inv&&act);
 assert.equal(company(inv.r[4]),company(act.r[4]));
 assert.equal(inv.r[9],act.r[9]);
 assert(inv.r[11]&&act.r[11]);
 for(const x of [inv,act])assert(!all.some(y=>normal(y.r[1])===normal(x.r[1])&&String(y.r[11])===String(x.r[11])&&company(y.r[4])!==company(x.r[4])),'Конфликт номера');
 return {inv,act};
}
async function prepare(scope,docs){
 const {inv,act}=findDocuments(docs,scope.unit);
 const values=await g.read(scope.id,quote(scope.tab)+'A:'+scope.end,{unformatted:true});
 const rows=values.map((r,i)=>normal(r[0])==='цмик'?i+1:null).filter(Boolean);
 assert.equal(rows.length,1);
 const row=rows[0],range=quote(scope.tab)+'A'+row+':'+scope.end+row;
 const [current,format]=await Promise.all([g.read(scope.id,range,{unformatted:true}),loadGrid(scope,range)]);
 const before=rowData(current[0],scope.width);
 assert.deepEqual(before,rowData(values[row-1],scope.width));
 assert.equal(before[3],scope.type);
 const recordedCompany=company(before[1]);
 const registryCompany=company(inv.r[4]);
 const shortSeoName=scope.key==='seo'&&recordedCompany==='цмик'&&registryCompany==='оооцмик';
 assert(recordedCompany===registryCompany||shortSeoName,'Юрлицо контроля и реестра различается: '+before[1]+' / '+inv.r[4]);
 const targets=[[4,inv.r[9]],[5,String(inv.r[11])],[7,String(act.r[11])]];
 fs.writeFileSync('work/.redstar-snapshots/cmik-'+scope.key+'-before.snapshot.json',JSON.stringify({row,before,format,inv,act}));
 const requests=[];
 for(const [col,expected] of targets){
  assert(before[col]===''||String(before[col])===String(expected),'В контроле другой документ или сумма');
  const fill=docGap.has(background(format[col]));
  const userEnteredValue=typeof expected==='number'?{numberValue:expected}:{stringValue:expected};
  if(before[col]!==expected||fill)requests.push(patch(scope.gid,row,col,{userEnteredValue},'userEnteredValue'+(fill?','+bgFields:'')));
 }
 const oldNote=format[0].note;
 if(oldNote&&staleNote.test(oldNote))requests.push(patch(scope.gid,row,0,{},'note'));
 return {scope,row,range,before,format,targets,requests};
}
async function write(p){
 const {scope,row,range,before,format,targets,requests}=p;
 if(requests.length)await g.batch(scope.id,requests);
 const [checked,checkedFormat]=await Promise.all([g.read(scope.id,range,{unformatted:true}),loadGrid(scope,range)]);
 const expected=before.slice();
 for(const [col,value] of targets){
  expected[col]=value;
  assert(!docGap.has(background(checkedFormat[col])));
 }
 assert.deepEqual(rowData(checked[0],scope.width),expected);
 assert(!staleNote.test(checkedFormat[0].note||''));
 for(const col of [6,8,...(scope.key==='seo'?[9,10]:[])]){
  assert.deepEqual(checkedFormat[col]?.dataValidation,format[col]?.dataValidation);
 }
 console.log(JSON.stringify({key:scope.key,row,amount:expected[4],invoice:expected[5],act:expected[7],updated:requests.length>0}));
}
(async()=>{
 const tabs=['Ноябрь 2026','Декабрь 2026'];
 const data=await g.readMany(registry,tabs.map(t=>quote(t)+'A:N'),{unformatted:true});
 const docs=data.flatMap((rows,i)=>rows.map((r,j)=>({tab:tabs[i],row:j+1,r}))).filter(x=>/^ноябрь\s*['’]?\s*(2026|26)$/i.test(normal(x.r[8])));
 const prepared=await Promise.all(scopes.map(scope=>prepare(scope,docs)));
 const result=await Promise.allSettled(prepared.map(write));
 for(const status of result)if(status.status==='rejected'){
  console.error(status.reason?.message);process.exitCode=1;
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});

