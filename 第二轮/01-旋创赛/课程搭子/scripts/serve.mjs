import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
const dist=process.argv.includes('--dist');
if(!dist)await import('./build.mjs');
const root=fileURLToPath(new URL(dist?'../build/site/':'../web/',import.meta.url));
const runner=fileURLToPath(new URL('../skills/course-buddy/assets/runner/',import.meta.url));
const downloads=fileURLToPath(new URL('../build/site/downloads/',import.meta.url));
const examples=fileURLToPath(new URL('../build/site/examples/',import.meta.url));
const portIndex=process.argv.indexOf('--port');
const port=portIndex<0?4182:Number(process.argv[portIndex+1]);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('无效端口');
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.gif':'image/gif','.ico':'image/x-icon','.zip':'application/zip'};
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(path.includes('\\')||path.split('/').some(p=>p==='..'||p.startsWith('.')))throw new Error('Forbidden');
  const prefix=!dist&&path.startsWith('/activity/')?'/activity/':!dist&&path.startsWith('/downloads/')?'/downloads/':!dist&&path.startsWith('/examples/')?'/examples/':!dist&&path==='/data/hepatitis-notes.md'?'/data/':null;
  const base=prefix==='/activity/'?runner:prefix==='/downloads/'?downloads:prefix==='/examples/'?examples:prefix==='/data/'?resolve(examples,'../data'):root;
  const relative=prefix?path.slice(prefix.length):path.slice(1);
  const name=(relative.endsWith('/')||!relative)?relative+'index.html':relative;
  const file=resolve(base,name);
  if(!file.startsWith(resolve(base)+sep)||!mime[extname(file)])throw new Error('Forbidden');
  const body=await readFile(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
  res.end(req.method==='HEAD'?undefined:body);
 }catch(e){res.writeHead(e.message==='Forbidden'?403:404,{'Content-Type':'text/plain; charset=utf-8'});res.end('未找到资源');}
});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('Local: http://localhost:'+port));
