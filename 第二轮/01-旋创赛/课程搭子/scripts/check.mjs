import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pressureCycle,ventilate} from '../src/models.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const publicRoot=resolve(root,'public');
const catalog=JSON.parse(await readFile(resolve(publicRoot,'data/resources.json'),'utf8'));
const exists=async path=>{
 const pathname=new URL(path,'http://localhost').pathname;
 assert.ok(!pathname.includes('..'));
 const target=resolve(publicRoot,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
 assert.ok((await stat(target)).isFile(),path);
};
const ids=new Set();
for(const r of catalog.resources){
 assert.ok(!ids.has(r.id));ids.add(r.id);await exists(r.viewer_url);
 for(const key of ['media_url','poster_url','vector_url'])if(r[key])await exists(r[key]);
 if(r.kind!=='interactive'){assert.ok(r.observe&&r.limit&&r.credit&&r.license);assert.equal(new URL(r.source_url).protocol,'https:');}
}
const frames=JSON.parse(await readFile(resolve(publicRoot,'data/diaphragm-frames.json'),'utf8'));
assert.equal(frames.durations.length,31);assert.equal(frames.durations.reduce((a,b)=>a+b,0),2720);
const png=await readFile(resolve(publicRoot,'.'+frames.sprite));
assert.equal(png.readUInt32BE(16),frames.columns*frames.width);
assert.equal(png.readUInt32BE(20),Math.ceil(frames.durations.length/frames.columns)*frames.height);
const gif=await readFile(resolve(publicRoot,'media/a01-diaphragm-motion.gif'));assert.equal(gif.subarray(0,3).toString(),'GIF');
for(const point of [0,50,100])assert.equal(pressureCycle(point).flow,0);
assert.equal(pressureCycle(0).trans,5);assert.equal(pressureCycle(50).trans,8);assert.equal(pressureCycle(50).volume,.5);
for(const t of [10,25,60,75]){const dt=.0001,derivative=(pressureCycle(t+dt).volume-pressureCycle(t-dt).volume)/(2*dt/100*5);assert.ok(Math.abs(derivative-pressureCycle(t).flow)<1e-7);}
assert.deepEqual(ventilate(400,15,150),{ve:6000,va:3750,dead:2250});
assert.equal(ventilate(150,40,150).va,0);assert.equal(ventilate(500,12,0).va,6000);assert.throws(()=>ventilate(100,12,150));
const deploy=JSON.parse(await readFile(resolve(root,'vercel.json'),'utf8'));assert.equal(deploy.outputDirectory,'dist');
console.log('PASS：资源直链、页面路径、原GIF帧与时长、压力和通气模型条件、本地构建配置。教学效果和Vercel线上行为仍需实际验证。');
