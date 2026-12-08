const fs = require('node:fs');
const assert = require('node:assert/strict');
const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const prefix = 'work/.redstar-snapshots/';
const s = JSON.parse(fs.readFileSync(prefix + 'payments.snapshot.json','utf8'));
const records = {
  pod: { row: 23, no: 536, total: 207000, slices: [39000, 4000, 109000, 55000] },
  vol: { row: 26, no: 539, total: 99800, slices: [19800, 45000, 35000] },
  fen: { row: 31, no: 541, total: 69800, slices: [18500, 51300] },
  vetNov: { row: 60, no: 522, total: 32760, slices: [17500, 10260, 5000] },
  vetAct: { row: 61, no: 33, total: 32760, slices: [17500, 10260, 5000] },
  vetDec: { row: 62, no: 523, total: 93800, slices: [17500, 51300, 25000] },
};
const configs = {
 tp: [
  { title: 'Декабрь 26', end: 54, insert:14, ref:4,
    rows:[[5,'Подмосковье (безопасность)','pod',1],[6,'Подмосковье (ТП)','pod',0],[7,'Феникс','fen',0],[10,'Волжские краски','vol',0]], newInvoice:['vetDec',0] },
  { title: 'Ноябрь 26', end: 57, insert:14, ref:4, rows:[], newInvoice:['vetNov',0], newAct:'vetAct' },
 ],
 seo: [
  { title: 'Декабрь 2026', end: 22,
    rows:[[3,'Подмосковье','pod',2],[8,'Волжские краски','vol',1],[9,'Феникс','fen',1],[12,'Ветрален','vetDec',1]] },
  { title: 'Ноябрь 2026', end: 23, insert:12, ref:4, rows:[], newInvoice:['vetNov',1], newAct:'vetAct' },
 ],
};
const blue = [207,226,243];
const red = [244,204,204];
const bgFields = 'userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const gridFields = 'sheets(properties(sheetId,title),data(startRow,rowData(values(userEnteredValue,note,dataValidation,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
const obj = value => ({[typeof value === 'boolean' ? 'boolValue' : typeof value === 'number' ? 'numberValue' : 'stringValue']:value});
const mark = color => ({ backgroundColorStyle:{rgbColor:Object.fromEntries(['red','green','blue'].map((k,i)=>[k,color[i]/255]))} });
const paintValue = (value,color) => ({ ...(value===null?{}:{userEnteredValue:obj(value)}), userEnteredFormat:mark(color) });
const textOf = entry => entry?.userEnteredValue?.stringValue;
const coord = (id,row,col) => ({sheetId:id,rowIndex:row-1,columnIndex:col});
const gridRange = (id,row,width) => ({sheetId:id,startRowIndex:row-1,endRowIndex:row,startColumnIndex:0,endColumnIndex:width});
const set = (id,row,col,values,fields) => ({updateCells:{start:coord(id,row,col),rows:[{values}],fields}});
const makeRange = (cfg,last=cfg.end) => "'" + cfg.title + "'!A1:" + cfg.letter + last;
const fullRow = (r,n) => Array.from({length:n},(_,i)=>r?.[i]??'');
const expectedRows = (v,len,w) => Array.from({length:len},(_,i)=>fullRow(v[i],w));
function normalizeRgb(format) {
 const c=format?.backgroundColorStyle?.rgbColor||format?.backgroundColor;
 return c ? ['red','green','blue'].map(k=>Math.round((c[k]||0)*255)) : [];
}
async function grid(id,ranges) {
 const p=await g.sheetsApi().spreadsheets.get({spreadsheetId:id,ranges,fields:gridFields});
 return new Map(p.data.sheets.map(tab=>[tab.properties.title,tab.data[0].rowData]));
}
function sumInvoices(values) {
 const rows=values.slice(2).filter(r=>r[0]&&typeof r[4]==='number');
 return {billed:rows.filter(r=>r[0]!=='Хронос').reduce((n,r)=>n+r[4],0), cash:rows.filter(r=>r[0]==='Хронос').reduce((n,r)=>n+r[4],0)};
}
async function checkRegistry(){
 assert(s.complete);
 const titles=['Декабрь 2026','Ноябрь 2026'];
 const current=await g.readMany(s.ids.registry,titles.map(t=>"'"+t+"'!A:N"),{unformatted:true});
 for(const [i,t] of titles.entries()){
  const source=s.sources.registry.tabs.find(x=>x.title===t);
  assert.deepEqual(current[i],source.values,'Реестр изменился: '+t);
 }
 for(const rec of Object.values(records)){
  const src=current[0][rec.row-1];
  assert.equal(src[9],rec.total);
  assert.equal(src[11],rec.no);
  assert.equal(rec.slices.reduce((a,b)=>a+b,0),rec.total);
 }
}
async function prepare(k){
 const id=s.ids[k];
 const config=configs[k];
 const width=k==='tp'?11:13;
 for(const cfg of config){ cfg.letter=k==='tp'?'K':'M'; }
 const ranges=config.map(c=>makeRange(c));
 const [values,styles]=await Promise.all([g.readMany(id,ranges,{unformatted:true}),grid(id,ranges)]);
 const originalGrid=Object.fromEntries(styles);
 fs.writeFileSync(prefix+k+'-payment-backup.snapshot.json',JSON.stringify({values,originalGrid}));
 const requests=[];
 for (const [j,c] of config.entries()){
  const tab=s.sources[k].tabs.find(t=>t.title===c.title);
  c.sheetId=tab.sheetId;
  const prior=expectedRows(tab.values,c.end,width);
  if(k==='tp'&&c.title==='Ноябрь 26'){
   [prior[15][4],prior[15][5],prior[15][7]]=[16500,'556','34'];
  }
  assert.deepEqual(expectedRows(values[j],c.end,width),prior,'Контроль изменился: '+c.title);
  c.expected=prior;
  c.expectedFormat=[];
  const data=styles.get(c.title);
  for(const [r,project,key,part] of c.rows){
   const rec=records[key];
   const row=c.expected[r-1];
   assert.equal(row[0],project);
   assert.equal(row[4],'');
   assert.equal(row[5],'');
   const oldNote=data[r-1].values[5]?.note;
   assert(!oldNote||/Нужна разбивка по услугам/.test(oldNote),'Изменилось примечание '+project);
   const fields='userEnteredValue,'+bgFields;
   requests.push(set(c.sheetId,r,4,[paintValue(rec.slices[part],blue)],fields));
   requests.push(set(c.sheetId,r,5,[paintValue(String(rec.no),blue)],fields+',note'));
   [row[4],row[5]]=[rec.slices[part],String(rec.no)];
   c.expectedFormat.push([r,4,blue],[r,5,blue]);
  }
  if(!c.insert)continue;
  const r=c.insert;
  const [recKey,part]=c.newInvoice;
  const rec=records[recKey];
  const act=c.newAct?String(records[c.newAct].no):null;
  assert.equal(c.expected.filter(x=>x[0]==='Ветрален').length,0);
  assert.equal(c.expected[r-2][3],'Предоплата');
  assert.equal(c.expected[r-2][0],'Полный привод');
  assert.equal(textOf(data[c.ref-1].values[3]),'Предоплата');
  requests.push({insertDimension:{range:{sheetId:c.sheetId,dimension:'ROWS',startIndex:r-1,endIndex:r},inheritFromBefore:true}});
  for(const pasteType of ['PASTE_FORMAT','PASTE_DATA_VALIDATION']){
   requests.push({copyPaste:{source:gridRange(c.sheetId,c.ref,width),destination:gridRange(c.sheetId,r,width),pasteType,pasteOrientation:'NORMAL'}});
  }
  const row=fullRow(['Ветрален','ИП Печкина В. В.','','Предоплата',rec.slices[part],String(rec.no),false,act??'',false,...(k==='seo'?[false,false]:[])],width);
  const cells=row.map(x=>x===''?{}:{userEnteredValue:obj(x)});
  requests.push(set(c.sheetId,r,0,cells,'userEnteredValue,note'));
  for(const [i,val,color] of [[4,rec.slices[part],blue],[5,String(rec.no),blue],[7,act,act?blue:red]]){
   requests.push(set(c.sheetId,r,i,[paintValue(val,color)],'userEnteredValue,'+bgFields));
   c.expectedFormat.push([r,i,color]);
  }
  c.expected.splice(r-1,0,row);
 }
 return {id,config,requests,width};
}
async function apply(p){
 await g.batch(p.id,p.requests);
 const ranges=p.config.map(c=>makeRange(c,c.expected.length));
 const [values,styles]=await Promise.all([g.readMany(p.id,ranges,{unformatted:true}),grid(p.id,ranges)]);
 for(const [j,c] of p.config.entries()){
  const actual=expectedRows(values[j],c.expected.length,p.width);
  assert.deepEqual(actual,c.expected,'Расхождение после записи: '+c.title);
  const data=styles.get(c.title);
  for(const [r,i,color] of c.expectedFormat){
   assert.deepEqual(normalizeRgb(data[r-1].values[i].userEnteredFormat),color);
   assert(!data[r-1].values[i].note);
  }
  if(c.insert){
   const controls=p.width===11?[6,8]:[6,8,9,10];
   for(const i of controls)assert.equal(data[c.insert-1].values[i].dataValidation?.condition?.type,'BOOLEAN');
  }
  console.log(JSON.stringify({title:c.title,gid:c.sheetId,editedRows:c.rows.map(x=>x[0]),insertedRow:c.insert,totals:sumInvoices(actual)}));
 }
}
(async()=>{
 const [_,tp,seo]=await Promise.all([checkRegistry(),prepare('tp'),prepare('seo')]);
 console.log('PRECHECK OK',tp.requests.length,seo.requests.length);
 if(!process.argv.includes('--apply'))return;
 const result=await Promise.allSettled([apply(tp),apply(seo)]);
 for(const x of result)if(x.status==='rejected'){
  console.error(x.reason?.message);process.exitCode=1;
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
