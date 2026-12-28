import {spawnSync,spawn} from 'node:child_process'
import {resolve,join} from 'node:path'
import {mkdirSync,mkdtempSync,readFileSync as read,writeFileSync as write,readdirSync,copyFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('.work',{recursive:true})
const temp=mkdtempSync(resolve('.work/run-')), config=join(temp,'mount.json'), audit=join(temp,'audit')
const env={...process.env, HOME:temp, USERPROFILE:temp, KNOLO_HOME:join(temp,'.knolo')}
const cli='node_modules/@knolo/cli/bin/knolo.mjs',box='node_modules/@knolo/box/bin/knolo-box.mjs',mcp='node_modules/@knolo/mcp/bin/knolo-mcp.mjs'
function run(tool,...args){
 const r=spawnSync(process.execPath,[tool,...args],{env,encoding:'utf8',timeout:30000})
 if(r.status!==0)throw Error(r.stderr+r.stdout)
 return r.stdout.trim()
}
const load=p=>JSON.parse(read(p,'utf8')),json=(p,a)=>write(p,JSON.stringify(a,null,2)+'\n')
const pack='evidence/skills.v5',policy='evidence/policy.json', mode=process.argv[2]
if(mode==='build'){
 const conf=join(temp,'box.json'),managed=join(temp,'managed'),pub=join(temp,'public')
 mkdirSync(managed);mkdirSync(pub)
 run(box,'init','--config',conf,'--skills',resolve('cards'),'--managed-skills',managed,'--agent','stage')
 run(box,'build','--config',conf)
 console.log(run(box,'export','--config',conf,'--out',pub,'--license','Apache-2.0'))
 const base=join(temp,'.knolo/box'), pins=load(join(base,'pins.json')).scopes.skills
 mkdirSync('evidence',{recursive:true})
 copyFileSync(join(pub,'skills.v5'),pack);copyFileSync(join(base,'policy.json'),policy)
 json('evidence/pin.json',{sha256:pins.sha256,stateRoot:pins.stateRoot})
}
const pin=load('evidence/pin.json')
assert.equal(createHash('sha256').update(read(pack)).digest('hex'),pin.sha256)
const verified=JSON.parse(run(cli,'verify',pack))
assert.equal(verified.verified,true)
assert.equal(verified.stateRoot,pin.stateRoot)
console.log('Verified V5',pin.stateRoot)
mkdirSync(audit)
run(cli,'mount','add','sha256:'+pin.sha256,'--path',resolve(pack),'--policy',resolve(policy),'--config',config,'--id','skills','--agent','stage','--audit-dir',audit)
const child=spawn(process.execPath,[mcp,'--config',config],{env,stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
let id=0
const send=m=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n')
async function rpc(method,params){
 send({method,params,id:++id})
 for(;;){
  const {value,done}=await lines.next()
  if(done) throw Error('MCP closed')
  const msg=JSON.parse(value)
  if(msg.id!==id)continue
  if(msg.error||msg.result?.isError)throw Error(JSON.stringify(msg))
  return msg.result
 }
}
const timer=setTimeout(()=>child.kill(),25000)
try{
 await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'stage-hold',version:'1.0.0'}})
 send({method:'notifications/initialized'})
 const tool=(await rpc('tools/list',{})).tools.find(t=>t.name==='knolo_search')
 assert.ok(tool)
 const {assess,fixture}=await import('./reconcile.mjs')
 const cases=[
  ['stale-checkpoint','stale checkpoint','HOLD',(p,b,a)=>{
   b.batches.push({award:'gold',ids:['A014']})
   a.batches.push({award:'gold',ids:['A013']})
  }],
  ['batch-remainder','batch remainder','READY',()=>{}],
  ['session-boundary','session boundary','HOLD',(p,b)=>b.live=false]
 ]
 for(const [card,query,want,mutate] of cases){
  const input=fixture()
  mutate(...input)
  const decision=assess(...input)
  assert.equal(decision.action,want)
  const before=new Set(readdirSync(audit))
  const response=await rpc('tools/call',{name:tool.name,arguments:{query,limit:1}})
  const [hit]=JSON.parse(response.content[0].text).hits
  assert.ok(hit?.excerpt.includes('cards/'+card+'/SKILL.md'),query)
  const created=readdirSync(audit).filter(f=>!before.has(f)&&f.endsWith('.json'))
  assert.equal(created.length,1)
  const record=load(join(audit,created[0]))
  assert.equal(record.stateRoot,pin.stateRoot)
  const bundle=join(temp,card+'.json'), dest='evidence/'+card
  run(cli,'receipt','export',record.receiptId,'--config',config,'--out',bundle)
  const check=f=>{
   const v=JSON.parse(run(cli,'receipt','verify',f,'--pack',pack))
   assert.equal(v.ok,true);assert.equal(v.decision,'allow')
   assert.equal(v.byteSha256,pin.sha256);assert.equal(v.stateRoot,pin.stateRoot)
   const c=JSON.parse(run(cli,'receipt','cite',f,'--pack',pack))
   assert.equal(c.pack.byteSha256,pin.sha256)
   return {verify:v,cite:c}
  }
  const fresh=check(bundle)
  if(mode==='record'||mode==='build'){
   copyFileSync(bundle,dest+'.json')
   json(dest+'.output.json',fresh)
  }
  const saved=check(dest+'.json')
  assert.deepEqual(saved,load(dest+'.output.json'))
  assert.equal(load(dest+'.json').receipt.query,record.query)
  assert.equal(load(dest+'.json').receipt.returned[0].objectId,hit.objectId)
  console.log(card,decision,saved.verify.receiptId,saved.cite.bundleSha256)
 }
}finally{clearTimeout(timer);child.stdin.end();child.kill()}
