const fs = require('node:fs');
const assert = require('node:assert/strict');
const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const prefix = 'work/.redstar-snapshots/';
const id = '1lFH0VwRQn9bOVBI1X1xpTYFTlRgqsXBm4k5SjYUz1aU';
const sheetId = 377874795;
const range = "'Ноябрь 2026'!A13:M18";
const pairs = ['Волковский театр (разовые работы)','ЯрКремль (разовые работы)'];
const note = 'Разовые SEO-работы за ноябрь 2026. По подтверждению руководителя отдельная оплата не предусмотрена; счёт и акт не требуются.';
const bgFields = 'userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const fields = 'sheets(properties(sheetId,title),data(startRow,rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
function color(cell) {
 const f=cell?.userEnteredFormat;
 const rgb=f?.backgroundColorStyle?.rgbColor||f?.backgroundColor;
 return rgb ? '#'+['red','green','blue'].map(k=>Math.round((rgb[k]||0)*255).toString(16).padStart(2,'0')).join(''):'';
}
async function readGrid(){
 const response=await g.sheetsApi().spreadsheets.get({spreadsheetId:id,ranges:[range],fields});
 const tab=response.data.sheets[0];
 assert.equal(tab.properties.sheetId,sheetId);
 return tab.data[0];
}
function build(startRow,row,column,cell,mask){
 return {updateCells:{start:{sheetId,rowIndex:startRow+row,columnIndex:column},rows:[{values:[cell]}],fields:mask}};
}
(async()=>{
 const [before,data]=await Promise.all([g.read(id,range,{unformatted:true}),readGrid()]);
 const requests=[];
 const matches=pairs.map(p=>before.findIndex(row=>row[0]===p));
 assert(matches.every(i=>i>=0));
 fs.writeFileSync(prefix+'seo-november-one-off-backup.snapshot.json',JSON.stringify({before,data}));
 for(const row of matches){
  for(const col of [4,5,7])assert(!before[row][col],'Проверь появившийся документ');
  const cells=data.rowData[row].values;
  const prev=cells[0].note;
  assert(!prev||prev===note||/В эффективности есть часы\. Счёт за ноябрь 2026 в реестре не найден/.test(prev),'Появилось новое примечание');
  requests.push(build(data.startRow,row,0,{note},'note'+(color(cells[0])==='#ffe599'?','+bgFields:'')));
  for(const col of [5,7])if(color(cells[col])==='#f4cccc')requests.push(build(data.startRow,row,col,{},bgFields));
 }
 await g.batch(id,requests);
 const [after,result]=await Promise.all([g.read(id,range,{unformatted:true}),readGrid()]);
 assert.deepEqual(after,before);
 for(const row of matches){
  const cells=result.rowData[row].values;
  assert.equal(cells[0].note,note);
  assert.notEqual(color(cells[0]),'#ffe599');
  for(const col of [5,7])assert.notEqual(color(cells[col]),'#f4cccc');
  console.log(data.startRow+row+1,after[row][0]);
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
