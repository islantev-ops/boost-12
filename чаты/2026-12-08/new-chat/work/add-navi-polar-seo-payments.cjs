const fs=require('node:fs');
const assert=require('node:assert/strict');
const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const id='1lFH0VwRQn9bOVBI1X1xpTYFTlRgqsXBm4k5SjYUz1aU';
const registry='1i7sWe9S00PwA-J4a23-PCLNmOqyTeMTA2Ia3ueiKLyM';
const nov={title:'Ноябрь 2026',gid:377874795,period:/^ноябрь\s*['’]?\s*(2026|26)$/i};
const dec={title:'Декабрь 2026',gid:202612041,period:/^декабрь\s*['’]?\s*(2026|26)$/i};
const jobs=[
 {tab:nov,project:'Полярик',type:'УПД',typePattern:/^упд$/i,number:39,amount:51300,company:'ИП Касмынина'},
 {tab:nov,project:'Навиком',type:'Акт',typePattern:/^акт$/i,number:38,amount:50000,company:'ООО Навиком'},
 {tab:dec,project:'Навиком',type:'Счёт',typePattern:/^сч[её]т$/i,number:560,amount:50000,company:'ООО Навиком'},
];
const fields='sheets(properties(sheetId,title),data(startRow,rowData(values(userEnteredValue,note,dataValidation,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
const bgFields='userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const highlight=new Set(['#fce8e6','#f4cccc']);
const stale=' Сумма по договору — счёта в реестре пока нет';
const norm=v=>String(v??'').trim().toLowerCase();
const company=v=>norm(v).replace(/[«»"\s]/g,'');
const rowData=(r,n=13)=>Array.from({length:n},(_,i)=>r?.[i]??'');
const quote=t=>"'"+t+"'!";
function background(cell){
 const f=cell?.userEnteredFormat;
 const rgb=f?.backgroundColorStyle?.rgbColor||f?.backgroundColor;
 return rgb?'#'+['red','green','blue'].map(k=>Math.round((rgb[k]??0)*255).toString(16).padStart(2,'0')).join(''):'';
}
function put(job,col,cell,mask){
 return {updateCells:{start:{sheetId:job.tab.gid,rowIndex:job.row-1,columnIndex:col},rows:[{values:[cell]}],fields:mask}};
}
async function loadGrid(jobs){
 const ranges=jobs.map(j=>j.range);
 const result=await g.sheetsApi().spreadsheets.get({spreadsheetId:id,ranges,fields});
 return new Map(result.data.sheets.flatMap(s=>s.data.map(d=>[s.properties.sheetId+':'+(d.startRow+1),d.rowData[0].values])));
}
const key=job=>job.tab.gid+':'+job.row;
function selectDocument(job,docs){
 const month=docs.filter(x=>job.tab.period.test(norm(x.r[8])));
 const matches=month.filter(x=>norm(x.r[5])===norm(job.project)&&norm(x.r[6])==='сео'&&job.typePattern.test(norm(x.r[1])));
 assert.equal(matches.length,1,'Нет однозначной записи '+job.project+' '+job.tab.title+' '+job.type);
 const doc=matches[0];
 assert.equal(doc.r[11],job.number);
 assert.equal(doc.r[9],job.amount);
 assert.equal(company(doc.r[4]),company(job.company));
 assert(!month.some(x=>x!==doc&&job.typePattern.test(norm(x.r[1]))&&String(x.r[11])===String(doc.r[11])&&company(x.r[4])!==company(doc.r[4])),'Конфликт номера');
 return doc;
}
(async()=>{
 const tabs=[nov,dec];
 const [control,registryRows]=await Promise.all([
  g.readMany(id,tabs.map(t=>quote(t.title)+'A:M'),{unformatted:true}),
  g.readMany(registry,tabs.map(t=>quote(t.title)+'A:N'),{unformatted:true}),
 ]);
 const docs=registryRows.flatMap((rows,i)=>rows.map((r,j)=>({tab:tabs[i].title,row:j+1,r})));
 for(const job of jobs){
  job.doc=selectDocument(job,docs);
  const scope=control[tabs.indexOf(job.tab)];
  const rows=scope.map((r,i)=>norm(r[0])===norm(job.project)?i+1:null).filter(Boolean);
  assert.equal(rows.length,1);
  job.row=rows[0];
  job.range=quote(job.tab.title)+'A'+job.row+':M'+job.row;
  job.before=rowData(scope[job.row-1]);
  const controlCompany=company(job.before[1]);
  const registryCompany=company(job.company);
  const expandedPolarName=job.project==='Полярик'&&controlCompany==='ипкасмынинаюлияивановна'&&registryCompany==='ипкасмынина';
  const expandedNaviName=job.project==='Навиком'&&controlCompany==='навиком'&&registryCompany==='ооонавиком';
  assert(controlCompany===registryCompany||expandedPolarName||expandedNaviName,'Юрлицо в контроле отличается');
 }
 const [rows,grid]=await Promise.all([g.readMany(id,jobs.map(j=>j.range),{unformatted:true}),loadGrid(jobs)]);
 const requests=[];
 for(const [i,job] of jobs.entries()){
  assert.deepEqual(rowData(rows[i][0]),job.before,'Строка изменилась');
  const current=grid.get(key(job));assert(current);
  job.expected=job.before.slice();
  job.touched=[];
  const data=job.tab===dec?[[4,job.amount],[5,String(job.number)]]:[[7,String(job.number)]];
  if(job.tab===nov)assert.equal(job.before[4],job.amount);
  for(const [col,wanted] of data){
   assert(job.before[col]===''||String(job.before[col])===String(wanted),'В контроле уже стоит другой документ');
   const cell={userEnteredValue:typeof wanted==='number'?{numberValue:wanted}:{stringValue:wanted}};
   let mask='userEnteredValue';
   if(highlight.has(background(current[col])))mask+=','+bgFields;
   if(job.type==='УПД'){
    const note='Закрывающий документ в реестре оформлен как УПД.';
    assert(!current[col]?.note||current[col].note===note,'Появилось примечание к документу');
    cell.note=note;mask+=',note';
   }
   requests.push(put(job,col,cell,mask));
   job.expected[col]=wanted;
   job.touched.push(col);
  }
  if(job.type==='УПД'&&typeof job.before[12]==='string'&&job.before[12].includes(stale)){
    job.expected[12]=job.before[12].replace(stale,'');
    requests.push(put(job,12,{userEnteredValue:{stringValue:job.expected[12]}},'userEnteredValue'));
  }
  fs.writeFileSync('work/.redstar-snapshots/seo-'+job.number+'-before.snapshot.json',JSON.stringify({job,current}));
 }
 await g.batch(id,requests);
 const [after,out]=await Promise.all([g.readMany(id,jobs.map(j=>j.range),{unformatted:true}),loadGrid(jobs)]);
 for(const [i,job] of jobs.entries()){
  assert.deepEqual(rowData(after[i][0]),job.expected);
  const verified=out.get(key(job));
  for(const col of job.touched)assert(!highlight.has(background(verified[col])));
  for(const col of [6,8,9,10])assert.deepEqual(verified[col]?.dataValidation,grid.get(key(job))[col]?.dataValidation);
  if(job.type==='УПД')assert.equal(verified[7].note,'Закрывающий документ в реестре оформлен как УПД.');
  console.log(JSON.stringify({tab:job.tab.title,row:job.row,project:job.project,type:job.type,number:job.number,amount:job.amount,sourceRow:job.doc.row}));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});


