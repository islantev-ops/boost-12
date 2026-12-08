const fs = require('node:fs');
const assert = require('node:assert/strict');
const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const prefix = 'work/.redstar-snapshots/';
const s = JSON.parse(fs.readFileSync(prefix+'payments.snapshot.json','utf8'));
const targets={tp:[['Декабрь 26',55],['Ноябрь 26',58]],seo:[['Декабрь 2026',22],['Ноябрь 2026',24]]};
const mask='sheets(properties(sheetId,title,gridProperties),basicFilter,merges,conditionalFormats,bandedRanges,data(startRow,startColumn,columnMetadata(pixelSize,hiddenByUser),rowMetadata(pixelSize),rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle,textFormat,wrapStrategy,verticalAlignment,horizontalAlignment),effectiveFormat(backgroundColor,backgroundColorStyle,textFormat),dataValidation))))';
const pink='#fce8e6';
const gray='#f2f2f2';
const legacy=new Set(['#cfe2f3','#ffe599','#e6b8af','#f4cccc']);
const docCols=new Set([5,7]);
const bgFields='userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const rowNotes={
 pink:'Розовый фон в столбце «Счет» или «Акт» означает, что номер документа не найден в реестре за этот период.',
 gray:'Серый фон отмечает особые условия, например наличные, приостановку или работы без отдельной оплаты. Подробности указаны в примечании или комментарии к проекту.',
};
const header=[
 {col:1,text:'Нет номера',note:rowNotes.pink,color:pink},
 {col:3,text:'Особые условия',note:rowNotes.gray,color:gray},
];
const channel=['red','green','blue'];
const value=c=>Object.values(c?.userEnteredValue||{})[0]??'';
function hex(rgb) {
 return rgb ? '#'+channel.map(k=>Math.round((rgb[k]??0)*255).toString(16).padStart(2,'0')).join(''):'';
}
const background = c=>hex(c?.userEnteredFormat?.backgroundColorStyle?.rgbColor||c?.userEnteredFormat?.backgroundColor);
const color = hex=>({rgbColor:Object.fromEntries(channel.map((k,i)=>[k, Number.parseInt(hex.slice(1+i*2,3+i*2),16)/255]))});
const format = hex=>({backgroundColorStyle:color(hex)});
function exception(tabType,project,a) {
 return project==='Хронос' || (tabType==='seo' && (
  ['НПО Нефть','Центр плюс'].includes(project)||a?.note?.includes('отдельная оплата не предусмотрена')
 ));
}
function targetFill(key, row, col) {
 const cells=row.values||[];
 const current=background(cells[col]);
 const project=value(cells[0]);
 if(!project)return current;
 if(exception(key,project,cells[0]))return gray;
 if(current==='#f4cccc'&&docCols.has(col)&&value(cells[col])==='')return pink;
 return legacy.has(current)?'':current;
}
const rowRange=(tab,row,start,end)=>({sheetId:tab.properties.sheetId,startRowIndex:row,endRowIndex:row+1,startColumnIndex:start,endColumnIndex:end});
function repeat(tab,row,col,end,hex){
 return { repeatCell:{range:rowRange(tab,row,col,end),cell:hex?{userEnteredFormat:format(hex)}:{},fields:bgFields} };
}
function legend(tab,entry){
 const {col,text,note,color:hex}=entry;
 const values=tab.data[0].rowData[0].values;
 assert.equal(value(values[col]),'','Легенда пересекается с непустой ячейкой '+tab.properties.title);
 assert(!values[col].note,'В ячейке легенды уже есть примечание');
 const userEnteredFormat={
   ...format(hex),
   textFormat:{fontSize:10,bold:true,foregroundColorStyle:color('#202124')},
   wrapStrategy:'CLIP',horizontalAlignment:'CENTER',verticalAlignment:'MIDDLE',
 };
 return {updateCells:{start:{sheetId:tab.properties.sheetId,rowIndex:0,columnIndex:col},rows:[{values:[{userEnteredValue:{stringValue:text},note,userEnteredFormat}]}],
   fields:'userEnteredValue,note,'+bgFields+',userEnteredFormat.textFormat.fontSize,userEnteredFormat.textFormat.bold,userEnteredFormat.textFormat.foregroundColorStyle,userEnteredFormat.wrapStrategy,userEnteredFormat.horizontalAlignment,userEnteredFormat.verticalAlignment'}};
}
async function load(key){
 const ranges=targets[key].map(([t,end])=>"'"+t+"'!A1:M"+end);
 const result=await g.sheetsApi().spreadsheets.get({spreadsheetId:s.ids[key],ranges,fields:mask});
 return result.data;
}
async function prepare(key){
 const before=await load(key);
 const audited=JSON.parse(fs.readFileSync(prefix+key+'-current-visual.snapshot.json','utf8'));
 assert.deepEqual(before,audited,'Таблица изменилась после проверки '+key);
 fs.writeFileSync(prefix+key+'-visual-before-legend.snapshot.json',JSON.stringify(before));
 const requests=[];
 for(const tab of before.sheets){
  assert(tab.properties.gridProperties.frozenRowCount>=2);
  assert(!tab.conditionalFormats?.length);
  requests.push(...header.map(h=>legend(tab,h)));
  const width=key==='tp'?11:13;
  for(const [row,current] of tab.data[0].rowData.entries()){
   if(row<2)continue;
   const cols=Array.from({length:width},(_,col)=>{
    const fill=targetFill(key,current,col);
    return fill===background(current?.values?.[col])?null:fill;
   });
   for(let col=0;col<width;){
    if(cols[col]===null){col++;continue;}
    const start=col;
    while(++col<width&&cols[col]===cols[start]){}
    requests.push(repeat(tab,row,start,col,cols[start]));
   }
  }
 }
 return {key,before,requests};
}
function verify(key,before,after){
 const width=key==='tp'?11:13;
 for(const previous of before.sheets){
  const next=after.sheets.find(t=>t.properties.sheetId===previous.properties.sheetId);
  assert.deepEqual(next.properties,previous.properties);
  assert.deepEqual(next.basicFilter,previous.basicFilter);
  assert.deepEqual(next.merges,previous.merges);
  const old=previous.data[0].rowData,newRows=next.data[0].rowData;
  for(const [r,oldRow] of old.entries()){
   const newRow=newRows[r];
   for(let c=0;c<13;c++){
    const a=oldRow.values?.[c],b=newRow.values?.[c];
    const label=r===0&&header.find(h=>h.col===c);
    assert.deepEqual(b?.dataValidation,a?.dataValidation);
    assert.deepEqual(b?.userEnteredValue,label?{stringValue:label.text}:a?.userEnteredValue);
    assert.equal(b?.note,label?label.note:a?.note);
    const expected=label?label.color:r>=2&&c<width?targetFill(key,oldRow,c):background(a);
    assert.equal(background(b),expected,previous.properties.title+' '+(r+1)+' '+(c+1));
   }
  }
  console.log(previous.properties.title,previous.properties.sheetId,header.map(h=>h.text).join(' / '));
 }
}
(async()=>{
 const changes=await Promise.all(Object.keys(targets).map(prepare));
 const statuses=await Promise.allSettled(changes.map(async ({key,before,requests})=>{
  console.log(key,'запросов',requests.length);
  await g.batch(s.ids[key],requests);
  verify(key,before,await load(key));
 }));
 for(const status of statuses)if(status.status==='rejected'){
   console.error(status.reason?.message);process.exitCode=1;
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
