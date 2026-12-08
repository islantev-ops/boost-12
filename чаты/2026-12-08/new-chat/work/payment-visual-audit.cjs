const fs = require('node:fs');
const g = require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const prefix = 'work/.redstar-snapshots/';
const s = JSON.parse(fs.readFileSync(prefix+'payments.snapshot.json','utf8'));
const targets={tp:[['Декабрь 26',55],['Ноябрь 26',58]],seo:[['Декабрь 2026',22],['Ноябрь 2026',24]]};
const mask='sheets(properties(sheetId,title,gridProperties),basicFilter,merges,conditionalFormats,bandedRanges,data(startRow,startColumn,columnMetadata(pixelSize,hiddenByUser),rowMetadata(pixelSize),rowData(values(userEnteredValue,note,userEnteredFormat(backgroundColor,backgroundColorStyle,textFormat,wrapStrategy,verticalAlignment,horizontalAlignment),effectiveFormat(backgroundColor,backgroundColorStyle,textFormat),dataValidation))))';
function hex(rgb) {
 return rgb ? '#'+['red','green','blue'].map(k=>Math.round((rgb[k]??0)*255).toString(16).padStart(2,'0')).join(''):'';
}
const bg = format=>hex(format?.backgroundColorStyle?.rgbColor||format?.backgroundColor);
const fg = format=>hex(format?.textFormat?.foregroundColorStyle?.rgbColor||format?.textFormat?.foregroundColor);
const ref = (col,row)=>String.fromCharCode(65+col)+(row+1);
const name = c=>c?.userEnteredValue?.stringValue||'';
function describe(tab){
 const d=tab.data[0],rs=d.rowData;
 console.log(tab.properties.title,JSON.stringify(tab.properties.gridProperties),JSON.stringify({basicFilter:tab.basicFilter,merges:tab.merges,conditional:(tab.conditionalFormats||[]).map(x=>[x.ranges,x.booleanRule?.condition]),banded:(tab.bandedRanges||[]).map(x=>x.range),top:rs[0].values.map((c,i)=>[ref(i,0),name(c),d.columnMetadata[i]?.pixelSize,d.columnMetadata[i]?.hiddenByUser,bg(c.userEnteredFormat),c.userEnteredFormat?.horizontalAlignment,c.userEnteredFormat?.textFormat?.fontSize]),topHeight:d.rowMetadata[0]?.pixelSize}));
 const colors = {};
 rs.slice(2).forEach(({values},i) => values?.forEach((c,j) => {
  const b=bg(c.userEnteredFormat),f=fg(c.userEnteredFormat),eb=bg(c.effectiveFormat),ef=fg(c.effectiveFormat);
  if(!['#ffffff',''].includes(b)||!['#000000',''].includes(f) || (eb&&eb!==b&&eb!=='#ffffff')||(ef&&f&&ef!==f)){
   const key=[b,f,eb,ef].join(' ');
   (colors[key]??=[]).push(ref(j,i+2));
  }
 }));
 console.log(JSON.stringify(colors));
 console.log('first manual notes and flags',JSON.stringify(rs.slice(2).flatMap(({values},i)=>values?.flatMap((c,j)=>c.note?[[ref(j,i+2),c.note]]:[])||[]).slice(0,40)));
}
(async()=>{
 await Promise.all(Object.entries(targets).map(async([k,tabs])=>{
  const ranges=tabs.map(([t,end])=>"'"+t+"'!A1:M"+end);
  const api=g.sheetsApi();
  let response;
  try {response=await api.spreadsheets.get({spreadsheetId:s.ids[k],ranges,fields:mask});}
  catch (e) {console.error(e.message); throw e;}
  fs.writeFileSync(prefix+k+'-current-visual.snapshot.json',JSON.stringify(response.data));
  response.data.sheets.forEach(describe);
 }));
})().catch(e=>{console.error(e.message);process.exitCode=1;});

