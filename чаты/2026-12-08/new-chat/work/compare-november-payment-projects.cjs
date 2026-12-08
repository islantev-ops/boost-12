const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const scope=[
 ['tpEfficiency','18v26yGaU-Za30XoVpO_b0DXIxfYoJBRfJW5pQzqjbDs',"'Ноябрь 2026'!A1:F53",2,3],
 ['tpControl','1_Mc45LEXX-XGrsU74Iz4fzfNgRbigCMeovm_g3SOkkU',"'Ноябрь 26'!A1:K",1,3],
 ['seoEfficiency','1L0i3_CG7d9m3NOiVJgTmxrWGrL5-B_z7hUX1rfAEOt4',"'Ноябрь 2026'!A1:C19",2,5],
 ['seoControl','1lFH0VwRQn9bOVBI1X1xpTYFTlRgqsXBm4k5SjYUz1aU',"'Ноябрь 2026'!A1:M",1,3]
];
(async()=>{
 const items=await Promise.all(scope.map(async ([key,id,range,col,start])=>{
  const rows=await g.read(id,range,{unformatted:true});
  return [key,rows.map((r,i)=>[i+1,r[col-1],...(key.endsWith('Efficiency')?[r[2],r[5]||'']:[r[3],r[5],r[7],key==='tpControl'?r[9]:r[12]])]).filter(row=>row[0]>=start&&row[1])];
 }));
 for(const [k,rows] of items)console.log(k,JSON.stringify(rows));
})().catch(e=>{console.error(e.message);process.exitCode=1;});
