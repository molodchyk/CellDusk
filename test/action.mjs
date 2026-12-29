/** Automate the real popup target in a disposable Chromium profile.
 * The toolbar popup isn't included in Playwright's context.pages().
 */
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {writeFile} from 'node:fs/promises'
import {out,sleep} from './kit.mjs'
export async function action({context,worker,root},sheet,locale='en') {
  await sheet.bringToFront()
  const dev=await context.newCDPSession(sheet)
  await worker.evaluate(()=>chrome.action.openPopup())
  let popup
  for(let i=0;i<80 && !popup;i++) {
    await sleep(60)
    popup=(await dev.send('Target.getTargets')).targetInfos.find(t=>t.url===root+'popup.html'&&t.type==='page')
  }
  assert(popup,'Chrome did not display the action')
  const {sessionId}=await dev.send('Target.attachToTarget',{targetId:popup.targetId,flatten:false})
  let id=0
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const seq=++id
    const handle=event=>{
      if(event.sessionId!==sessionId)return
      const msg=JSON.parse(event.message)
      if(msg.id!==seq)return
      clearTimeout(timer)
      dev.off('Target.receivedMessageFromTarget',handle)
      if(msg.error) reject(new Error(msg.error.message))
      else resolve(msg.result)
    }
    const timer=setTimeout(()=>reject(new Error('Popup timeout '+method)),6000)
    dev.on('Target.receivedMessageFromTarget',handle)
    dev.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:seq,method,params})}).catch(reject)
  })
  const run=async (fn,arg)=>{
    const expression='('+fn.toString()+')('+JSON.stringify(arg)+')'
    const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
    if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text)
    return result.value
  }
  await run(async()=>{await document.fonts.ready})
  await sleep(380)
  const metrics=()=>run(()=>({
    width:innerWidth,height:innerHeight,totalWidth:document.documentElement.scrollWidth,
    totalHeight:document.documentElement.scrollHeight,font:getComputedStyle(document.body).font,
    name:document.title,connected:document.getElementById('context').hidden,
    saved:document.getElementById('save').parentElement.dataset.saved,
    rect:document.body.getBoundingClientRect().toJSON()
  }))
  const screenshot=async (suffix='')=>{
    const {data}=await send('Page.captureScreenshot',{format:'png'})
    await writeFile(join(out,'action-'+locale+suffix+'.png'),Buffer.from(data,'base64'))
  }
  const pointer=async (type,selector)=>{
    const at=await run(q=>{
      const r=document.querySelector(q).getBoundingClientRect()
      return {x:r.x+r.width/2,y:r.y+r.height/2}
    },selector)
    await send('Input.dispatchMouseEvent',{type,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1,...at})
  }
  const click=async selector=>{
    await pointer('mousePressed',selector)
    await pointer('mouseReleased',selector)
  }
  async function close() {
    await dev.send('Target.closeTarget',{targetId:popup.targetId})
    await dev.detach()
  }
  return {run,metrics,screenshot,click,pointer,send,close}
}
