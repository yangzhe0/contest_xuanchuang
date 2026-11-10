import {mkdir,rm,readFile,writeFile,cp} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out=path.join(root,'output','vercel');
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(path.join(root,'public'),out,{recursive:true});
await rm(path.join(out,'vendor','mermaid.min.js'),{force:true});

const kbRaw=await readFile(path.join(root,'data','knowledge_base.json'),'utf8');
const kb=JSON.parse(kbRaw);
const htmlRaw=await readFile(path.join(root,'public','index.html'),'utf8');
const htmlWithKb=htmlRaw.replace('</head>',`<script>window.__KB__=${JSON.stringify(kb)};</script></head>`);
await writeFile(path.join(out,'index.html'),htmlWithKb,'utf8');
await writeFile(path.join(out,'api-knowledge.json'),JSON.stringify(kb),'utf8');
await cp(path.join(root,'openapi-skill.json'),path.join(out,'openapi-skill.json'));
console.log('Built Vercel static bundle at',out);
