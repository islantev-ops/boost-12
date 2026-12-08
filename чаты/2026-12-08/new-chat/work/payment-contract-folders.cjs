const g=require('D:/GPT Codex Redstar/Codex-config/redstar/lib/gsheets');
const folders=[['Феникс Договоры','1FRwyMNyN7Hdlkht-Jnf-_aDr-1C7y_3-'],['Подмосковье Договор 2026','1eiZCC-x2_MwK6ISiMa1yAQwaR2xZp9Bv'],['Подмосковье Договор','15z6hKWMYhpYVlYa5GA_q2eTYxfC9JBDu'],['Подмосковье Договора SEO','1-gg414sOIRYVpfMk48WFE9gTapIL7elm']];
(async()=>await Promise.all(folders.map(async ([name,parent])=>{
 const f=await g.find('',{parent,pageSize:100});
 console.log(name, f.slice(0,40).map(x=>[x.name,x.id,x.mimeType]));
})))().catch(e=>{console.error(e.message);process.exitCode=1;});
