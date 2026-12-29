/** Real removal in a temporary browser. Read only the published feedback page.
 * Decline every outgoing write and third-party request. Never send a response.
 */
import assert from 'node:assert/strict'
import {launch,shot,sleep} from './kit.mjs'
const {context,worker,root,info,errors,report}=await launch({live:true})
const result={writes:0,external:0}
try {
  assert.match(info.name,/CellDusk/)
  const domain='https://molodchyk.com'
  await context.route(/^https?:/,async route=>{
    const r=route.request()
    if(!['GET','HEAD'].includes(r.method())){result.writes++;return route.abort()}
    if(new URL(r.url()).origin!==domain){result.external++;return route.abort()}
    return route.continue()
  })
  const expected=domain+'/extensions/uninstall/#product=celldusk&source=chrome&version='+info.version+'&lang='+info.language
  const self=await worker.evaluate(async()=>chrome.management.getSelf().then(ext=>({install:ext.installType,id:ext.id})))
  assert.equal(self.install,'development')
  assert.equal(root,'chrome-extension://'+self.id+'/')
  await sleep(350)
  // Browser kills this worker as part of removal. The new tab is the result.
  const pageOpened=context.waitForEvent('page',{timeout:15000})
  const uninstall=worker.evaluate(()=>chrome.management.uninstallSelf({showConfirmDialog:false})).catch(()=>{})
  const p=await pageOpened
  await uninstall
  await p.waitForURL(expected,{waitUntil:'domcontentloaded',timeout:25000})
  result.url=p.url()
  await p.locator('#feedback-form[action="https://formspree.io/f/xpprbkdy"]').waitFor({timeout:20000})
  result.product=await p.locator('#product-name').innerText()
  assert.equal(result.product,'CellDusk – Dark Mode for Excel Online')
  assert(await p.locator('#product-icon').evaluate(async img=>{await img.decode();return img.naturalWidth===128}))
  assert.equal(await p.locator('#reason').evaluate(s=>s.validity.valueMissing),true)
  await shot(p,'feedback')
  assert.equal(result.writes,0)
  assert.deepEqual(errors,[])
  result.pass=true
  console.log('PASS actual removal in isolated Chromium, correct form and icon, no POST',result)
} finally {await report('feedback',result);await context.close()}
