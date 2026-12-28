import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assess,fixture} from './reconcile.mjs'
test('one slot after the first twelve, then close with 107 eligible',()=>{
  const [p,b,a]=fixture()
  assert.deepEqual(assess(p,b,a),{action:'READY',next:1,eligible:108})
  for(const x of [b,a]) x.batches.push({award:'gold',ids:['A013']})
  assert.deepEqual(assess(p,b,a),{action:'CLOSE_AWARD',next:0,eligible:107})
  b.batches[1].ids[0]='A014'
  assert.deepEqual(assess(p,b,a),{action:'HOLD',reason:'checkpoint',next:0})
})
test('another award changes global eligibility only',()=>{
  const [p,b,a]=fixture()
  p.quotas.silver=2
  for(const x of [b,a]) x.batches.unshift({award:'silver',ids:['A019','A020']})
  assert.deepEqual(assess(p,b,a),{action:'READY',next:1,eligible:106})
  for(const x of [b,a]) x.batches.push({award:'gold',ids:['A020']})
  assert.equal(assess(p,b,a).reason,'seat')
})
for(const [name,mutate,reason] of [
  ['stale backup',(p,b,a)=>a.batches.push({award:'gold',ids:['A013']}),'checkpoint'],
  ['unannounced batch',(p,b,a)=>a.batches.pop(),'checkpoint'],
  ['rehearsal',(p,b)=>b.live=false,'session'],
  ['same title, new run',(p,b)=>b.session='hall-B-run-1','session'],
  ['unknown roster revision',(p,b,a)=>delete a.revision,'session'],
  ['bad quota',p=>p.quotas.gold=121,'overbooked'],
  ['short batch',(p,b,a)=>[b,a].forEach(x=>x.batches[0].ids.pop()),'batch size'],
  ['identical logs with phantom seat',(p,b,a)=>[b,a].forEach(x=>x.batches[0].ids[0]='A999'),'seat'],
  ['duplicate within batch',(p,b,a)=>[b,a].forEach(x=>x.batches[0].ids[0]='A002'),'seat'],
  ['duplicate roster',p=>p.seats.push('A001'),'plan']
]) test(name,()=>{
  const input=fixture()
  mutate(...input)
  assert.deepEqual(assess(...input),{action:'HOLD',reason,next:0})
})

