const base=process.env.BUDDY_URL||'https://study.zheoi.com';
const [op,id,arg]=process.argv.slice(2);
let path,method='GET',body;
if(op==='start'){path='/api/sessions';method='POST';body={mode:'external'};}
else if(op==='lesson')path='/api/lesson';
else if(op==='session')path='/api/sessions/'+id;
else if(op==='attempts')path='/api/sessions/'+id+'/attempts';
else if(op==='show'){path='/api/sessions/'+id+'/view';method='POST';body={view:arg};}
else if(op==='state'){path='/api/sessions/'+id+'/state';method='POST';body=JSON.parse(arg);}
else if(op==='reply'){path='/api/sessions/'+id+'/feedback';method='POST';body={clientId:crypto.randomUUID(),...JSON.parse(arg)};}
else throw Error('使用start、lesson、session、show、attempts、reply或state');
const r=await fetch(base+path,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
if(!r.ok)throw Error('服务返回HTTP '+r.status+': '+await r.text());
console.log(JSON.stringify(await r.json(),null,2));
