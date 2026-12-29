import test from 'node:test'
import assert from 'node:assert/strict'
import {DEFAULTS,KEY,THEMES,MODES,change,normalize,read,shown,writer} from '../src/settings.js'
const op=(key,value)=>({key,value})
const area=(start={})=>({
  values:{...start},
  async get(key){assert.equal(key,KEY);return structuredClone(this.values)},
  async set(data){Object.assign(this.values,structuredClone(data))}
})
const skip=async()=>{}
test('untrusted, missing and older preferences are normalized to a safe shape',()=>{
  for(const raw of [null,undefined,0,'blue',{},[],{mode:'root',follow:'true',last:true,rev:-10,theme:'xx'}]) {
    assert.deepEqual(normalize(raw),DEFAULTS)
  }
  assert.deepEqual(normalize({mode:'ribbon',theme:'pine',rev:2,extra:true}),
    {mode:'ribbon',theme:'pine',follow:false,last:'ribbon',rev:2})
  assert.deepEqual(normalize({mode:'original',last:'ribbon',follow:true}),{...DEFAULTS,mode:'original',last:'ribbon'})
  for(const invalid of [null,{},op('unknown'),op('mode','purple'),op('theme','red'),op('follow',1)]) {
    assert.throws(()=>change(DEFAULTS,invalid),TypeError)
  }
})
test('system, forced colors and comparison take precedence without persisting an override',()=>{
  for(const mode of MODES) for(const dark of [true,false]) for(const follow of [true,false]){
    const prefs={...DEFAULTS,mode,follow}
    assert.equal(shown(prefs,dark),follow && !dark?'original':mode)
    assert.equal(shown(prefs,dark,true),'original')
    assert.equal(shown(prefs,dark,false,true),'original')
    assert.equal(prefs.mode,mode)
    assert.equal(prefs.follow,follow)
  }
})
test('same last view restored across Original, a theme and shortcuts',()=>{
  const ribbon=change(DEFAULTS,op('mode','ribbon'))
  const original=change(ribbon,op('toggle'))
  assert.equal(original.mode,'original')
  assert.equal(change(original,op('toggle')).mode,'ribbon')
  assert.equal(change(original,op('follow',true)).mode,'ribbon')
  for(const value of THEMES) {
    const next=change(original,op('theme',value))
    assert.equal(next.theme,value)
    assert.equal(next.mode,'ribbon')
  }
  const auto=change(ribbon,op('follow',true))
  assert.equal(change(auto,op('mode','dark')).follow,false)
  assert.equal(change(auto,op('theme','navy')).follow,true)
  assert.deepEqual(change(auto,op('reset')),{...DEFAULTS,rev:auto.rev+1})
  let s=DEFAULTS
  for(const mode of ['ribbon','original','dark']) {
    s=change(s,op('cycle'))
    assert.equal(s.mode,mode)
  }
})
test('two windows and a burst of 60 independent edits are serialized and read back',async()=>{
  const store=area(),save=writer(store,skip)
  const tasks=Array.from({length:60},(_,i)=>i%2===0?op('mode',MODES[(i/2)%2]):op('theme',THEMES[((i-1)/2)%4]))
  const expected=tasks.reduce(change,DEFAULTS)
  const results=await Promise.all(tasks.map(save))
  assert.deepEqual(results.map(r=>r.rev),tasks.map((_,i)=>i+1))
  assert.deepEqual(await read(store),expected)
  const fresh=writer(store,skip)
  assert.deepEqual(await fresh(op('follow',true)),change(expected,op('follow',true)))
})
test('transient read, lost write and read-back interruption are retried without double toggling',async()=>{
  for (const fail of ['read','write','verify','acknowledgement']){
    const store=area()
    let reads=0,writes=0,pauses=0
    const save=writer({
      async get(k){
        reads++
        if ((fail==='read'&&reads===1)||(fail==='verify'&&reads===2)) throw Error('interrupted')
        return store.get(k)
      },
      async set(v){
        writes++
        if (fail==='write'&&writes===1) return
        await store.set(v)
        if(fail==='acknowledgement'&&writes===1)throw Error('interrupted')
      }
    },async()=>{pauses++})
    assert.equal((await save(op('toggle'))).mode,'original')
    assert.equal((await read(store)).rev,1)
    assert.equal(pauses,1)
    assert.equal(writes,fail==='write'?2:1)
  }
})
test('fail closed on a conflicting writer, failed verification or unavailable storage',async()=>{
  const store=area()
  let broken=true
  const save=writer({get:k=>store.get(k),set:v=>broken?Promise.resolve():store.set(v)},skip)
  await assert.rejects(save(op('mode','ribbon')),/verified/)
  broken=false
  await assert.rejects(save(op('mode','unknown')),TypeError)
  assert.equal((await save(op('mode','original'))).rev,1)
  const conflict=writer({
    get:k=>store.get(k),
    set:async v=>{await store.set({[KEY]:{...v[KEY],theme:'navy'}})}
  },skip)
  await assert.rejects(conflict(op('theme','pine')),RangeError)
  assert.equal((await read(store)).theme,'navy')
  let reads=0
  await assert.rejects(writer({async get(){reads++;throw Error('offline')}},skip)(op('theme','navy')),/offline/)
  assert.equal(reads,3)
})
