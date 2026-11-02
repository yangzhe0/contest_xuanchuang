import test from 'node:test';
import assert from 'node:assert/strict';
import {screeningCounts} from '../web/observe/screening/model.mjs';
test('screening observation keeps population totals and conditional denominators consistent',()=>{
  for(let p=1;p<=30;p++){const c=screeningCounts(p);assert.equal(c.tp+c.fn,c.condition);assert.equal(c.tn+c.fp,c.absent);assert.equal(c.tp+c.fp+c.fn+c.tn,1000);assert.equal(c.tp/c.condition,.9);assert.equal(c.tn/c.absent,.9);assert.equal(c.ppv,c.tp/(c.tp+c.fp)*100);}
  assert.deepEqual([screeningCounts(10).tp,screeningCounts(10).fp,screeningCounts(10).ppv],[90,90,50]);
  const low=screeningCounts(1);assert.deepEqual([low.tp,low.fp,low.fn,low.tn],[9,99,1,891]);assert.ok(Math.abs(low.ppv-8.333333333333334)<1e-10);
  for(const p of [0,31,1.5,NaN,'10'])assert.throws(()=>screeningCounts(p));
});
