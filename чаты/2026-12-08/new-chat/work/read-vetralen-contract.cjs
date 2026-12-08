const fs=require('node:fs');
const root='D:/GPT Codex Redstar/Codex-config/redstar/lib';
const g=require(root+'/gsheets');
const { google }=require(require.resolve('googleapis',{paths:[root]}));
const fileId='1C0t2pBWwri28aLy20Efostd9dg9L1kF5';
const sheet=g.sheetsApi();
const get=auth=>google.drive({version:'v3',auth}).files.get({fileId,alt:'media',supportsAllDrives:true},{responseType:'arraybuffer'});
(async()=>{
 let response;
 try{response=await get(sheet.context._options.auth);}
 catch(e){if(![403,404].includes(Number(e.code)))throw e;console.log('service account:',e.code,e.message);response=await get(g.getUserAuth());}
 fs.writeFileSync('work/.redstar-snapshots/vetralen.docx',Buffer.from(response.data));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
