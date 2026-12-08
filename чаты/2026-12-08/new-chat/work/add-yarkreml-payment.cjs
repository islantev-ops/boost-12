const fs=require('node:fs');
const assert=require('node:assert/strict');
const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const prefix='work/.redstar-snapshots/';
const s=JSON.parse(fs.readFileSync(prefix+'payments.snapshot.json','utf8'));
const target=s.sources.tp.tabs.find(t=>t.title==='Ноябрь 26');
const registry=s.sources.registry.tabs.find(t=>t.title==='Декабрь 2026');
const r=16;
const range="'Ноябрь 26'!A16:K16";
const fields='sheets(properties(sheetId,title),data(rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle)))) )'.replace(' )',')');
const blue={red:207/255,green:226/255,blue:243/255};
const normalized=row=>Array.from({length:11},(_,i)=>row?.[i]??'');
const scope=column=>({sheetId:target.sheetId,rowIndex:r-1,columnIndex:column});
const colorFields='userEnteredFormat.backgroundColor,userEnteredFormat.backgroundColorStyle';
const put=(column,userEnteredValue)=>({updateCells:{start:scope(column),rows:[{values:[{userEnteredValue,userEnteredFormat:{backgroundColorStyle:{rgbColor:blue}}}]}],fields:'userEnteredValue,'+colorFields}});
async function readGrid(){
 const response=await g.sheetsApi().spreadsheets.get({spreadsheetId:s.ids.tp,ranges:[range],fields});
 return response.data.sheets[0].data[0].rowData[0].values;
}
(async()=>{
 assert(s.complete);
 const [latest,source,grid]=await Promise.all([
  g.read(s.ids.tp,range,{unformatted:true}),
  g.read(s.ids.registry,"'Декабрь 2026'!A63:N64",{unformatted:true}),
  readGrid()
 ]);
 assert.deepEqual(normalized(latest[0]),normalized(target.values[r-1]));
 assert.deepEqual(source,registry.values.slice(62,64));
 assert.equal(latest[0][0],'ЯрКремль'); assert.equal(source[0][5],'Яркремль');
 assert.equal(source[0][11],556); assert.equal(source[1][11],34);
 assert.match(grid[0].note,/Счёт за ноябрь 2026 в реестре не найден/);
 fs.writeFileSync(prefix+'tp-yarkreml-backup.snapshot.json',JSON.stringify({latest,source,grid}));
 const requests=[
  put(4,{numberValue:source[0][9]}),
  put(5,{stringValue:String(source[0][11])}),
  put(7,{stringValue:String(source[1][11])}),
  {updateCells:{start:scope(0),rows:[{values:[{}]}],fields:'note,'+colorFields}}
 ];
 await g.batch(s.ids.tp,requests);
 const [after,out]=await Promise.all([g.read(s.ids.tp,"'Ноябрь 26'!A1:K57",{unformatted:true}),readGrid()]);
 const expected=target.values.slice(0,57).map(normalized);
 [expected[r-1][4],expected[r-1][5],expected[r-1][7]]=[16500,'556','34'];
 assert.deepEqual(after.map(normalized),expected.slice(0,after.length));
 assert(!out[0].note); assert(!out[0].userEnteredFormat?.backgroundColorStyle);
 for(const c of [4,5,7]){
  const actual=out[c].userEnteredFormat.backgroundColorStyle.rgbColor;
  assert.deepEqual(Object.keys(blue).map(k=>Math.round(actual[k]*255)),[207,226,243]);
 }
 console.log(JSON.stringify({title:target.title,gid:target.sheetId,row:r,values:after[r-1],sums:after.filter((row,i)=>i>=2&&row[0]).reduce((o,row)=>{if(row[0]==='Хронос')o.cash+=row[4]||0;else o.invoices+=typeof row[4]==='number'?row[4]:0;return o;},{invoices:0,cash:0})}));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
