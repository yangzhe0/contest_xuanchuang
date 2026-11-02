import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {args,workspace,json,atomic} from './store.mjs';
import {activityPath,saveResponse} from './activity.mjs';
import {publicDefinition} from './activity-schema.mjs';
const {options:o}=args(['serve',...process.argv.slice(2)]),dir=await workspace(o.workspace),a=await json(activityPath(dir,o.activity));
const assets=fileURLToPath(new URL('../assets/runner/',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
async function body(req){const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>100000)throw Error('作答内容过大');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString());}
const server=http.createServer(async(req,res)=>{
 try{
  const port=server.address().port,hosts=new Set(['localhost:'+port,'127.0.0.1:'+port]);if(!hosts.has(req.headers.host))return send(res,403,{error:'只接受本机访问'});
  const url=new URL(req.url,'http://localhost:'+port);
  if(url.pathname.startsWith('/api/')){
   if(url.searchParams.get('token')!==a.token)return send(res,403,{error:'本次活动链接无效'});
   if(req.method==='GET'&&url.pathname==='/api/activity')return send(res,200,{activity:publicDefinition(a),response:await json(resolve(dir,'activities',a.id,'response.json'))});
   if(req.method==='POST'){
    if(!['http://localhost:'+port,'http://127.0.0.1:'+port].includes(req.headers.origin))return send(res,403,{error:'请在本次活动页面保存'});
    if(url.pathname==='/api/stop'){send(res,200,{stopped:true});server.close();setTimeout(()=>process.exit(0),100).unref();return;}
    if(!['/api/draft','/api/submit'].includes(url.pathname))return send(res,404,{error:'未知操作'});
    const response=await saveResponse(dir,a.id,await body(req),url.pathname==='/api/submit');return send(res,200,response);
   }
   return send(res,405,{error:'不支持的请求'});
  }
  if(req.method!=='GET')return send(res,405,{error:'不支持的请求'});
  const path=decodeURIComponent(url.pathname);if(path.includes('\\')||path.split('/').some(x=>x==='..'||x.startsWith('.')))return send(res,403,{error:'无效资源路径'});
  const file=resolve(assets,path==='/'?'index.html':path.slice(1));if(!file.startsWith(resolve(assets)+sep)||!mime[extname(file)])return send(res,404,{error:'未找到资源'});
  const bytes=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(bytes);
 }catch(e){send(res,e.code==='ENOENT'?404:409,{error:e.code==='ENOENT'?'活动资源不可用，请返回搭子恢复本次活动':e.message});}
});
server.listen(Number(o.port??0),'127.0.0.1',async()=>{const service={pid:process.pid,port:server.address().port,id:a.id};await atomic(resolve(dir,'activities',a.id,'service.json'),service);console.log('Local: http://localhost:'+service.port+'/?token='+a.token);});
