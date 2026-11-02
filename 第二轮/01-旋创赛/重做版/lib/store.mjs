import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
export const validId=id=>typeof id==='string'&&/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(id);
export class Store{
 constructor(folder){this.folder=resolve(folder);}
 path(id){if(!validId(id))throw Error('无效会话');return resolve(this.folder,id+'.json');}
 async create(courseVersion,mode='web'){const s={id:randomUUID(),courseVersion,mode,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),revision:0,view:'structure',question:'pair',messages:[],attempts:[],drafts:{},next:'从你当前的问题开始',unresolved:[]};await this.save(s);return s;}
 async get(id){return JSON.parse(await readFile(this.path(id),'utf8'));}
 async save(s){await mkdir(this.folder,{recursive:true});s.revision++;s.updatedAt=new Date().toISOString();const tmp=this.path(s.id)+'.'+randomUUID()+'.tmp';await writeFile(tmp,JSON.stringify(s,null,2),'utf8');await rename(tmp,this.path(s.id));return s;}
}
