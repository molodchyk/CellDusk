// This adapter runs only in the standalone file. No Chrome APIs are needed.
import {matrix} from '../src/colors.js'
import {normalize,shown,KEY,change,same,DEFAULTS} from '../src/settings.js'

const panel=document.getElementById('panel')
const book=document.getElementById('book')
const values=document.getElementById('matrix')
const dark=matchMedia('(prefers-color-scheme: dark)')
const contrast=matchMedia('(forced-colors: active)')
let current=DEFAULTS, holding=false, notify
function paint(){
  values.setAttribute('values',matrix(current.theme).map(x=>x.toFixed(7)).join(' '))
  book.dataset.view=shown(current,dark.matches,contrast.matches,holding)
  book.dataset.theme=current.theme
}
function receive(view) {
  if(view.rev<current.rev)return
  current=view
  paint()
  notify?.({[KEY]:{newValue:view}},'local')
}
dark.addEventListener('change',paint)
contrast.addEventListener('change',paint)
paint()
const updates=typeof BroadcastChannel==='function'?new BroadcastChannel('celldusk.offline.example.v1'):null
// A single IndexedDB transaction reads, applies and verifies each choice so
// concurrent previews of this static file keep independent edits.
function transaction(op) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('CellDusk offline preview',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('appearance')
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error('Storage blocked'))
    req.onsuccess=()=>{
      const db=req.result
      const tx=db.transaction('appearance',op?'readwrite':'readonly')
      const store=tx.objectStore('appearance')
      let after
      tx.oncomplete=()=>{db.close();resolve(after)}
      tx.onabort=()=>{db.close();reject(Error('Could not save'))}
      const get=store.get(KEY)
      get.onsuccess=()=>{
        const before=normalize(get.result)
        if(!op){after=before;return}
        after=change(before,op)
        store.put(after,KEY)
        const verify=store.get(KEY)
        verify.onsuccess=()=>{if(!same(verify.result,after))tx.abort()}
      }
    }
  })
}
async function reload(){
  const view=await transaction()
  receive(view)
  return {[KEY]:view}
}
updates?.addEventListener('message',()=>reload().catch(()=>{}))
const event={addListener:fn=>{notify=fn}}
window.previewAdapter={
  i18n:{getUILanguage:()=>'en-US',getMessage:key=>MESSAGES[key]?.message||''},
  storage:{local:{get:reload},onChanged:event},
  runtime:{sendMessage:async msg=>{
    if(msg.type!=='change')return {ok:false}
    const view=await transaction(msg.operation)
    receive(view)
    updates?.postMessage(true)
    return {ok:true,view}
  }},
  tabs:{query:async()=>[{id:1}],connect:()=>({
    onDisconnect:{addListener:()=>{}},
    onMessage:{addListener:fn=>queueMicrotask(()=>fn({type:'display',ready:true}))},
    postMessage:msg=>{holding=msg.hold;paint()}
  })}
}
panel.addEventListener('load',()=>{
  const inner=panel.contentDocument
  const resize=()=>{panel.style.height=Math.ceil(inner.body.getBoundingClientRect().height)+'px'}
  new ResizeObserver(resize).observe(inner.body)
  resize()
})
panel.srcdoc=PANEL_HTML
