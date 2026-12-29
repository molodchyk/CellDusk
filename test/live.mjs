/** Signed-out read-only check on Microsoft's public sample. No personal files or credentials. */
import assert from 'node:assert/strict'
import {launch,mode,set,sleep,shot,sample,difference} from './kit.mjs'
import {action} from './action.mjs'
const source='https://download.microsoft.com/download/1/4/E/14EDED28-6C58-4055-A65C-23B4DA81C4DE/Financial%20Sample.xlsx'
const names=process.argv.slice(2)
for (const kind of names.length?names:['view','embed']) {
  assert(['view','embed'].includes(kind))
  const url='https://view.officeapps.live.com/op/'+kind+'.aspx?src='+encodeURIComponent(source)
  const app=await launch({live:true})
  const {context,info,open,errors,report}=app
  const result={checked:new Date().toISOString(),url}
  const prefix='live-'+kind
  try {
    const page=await context.newPage()
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
    assert.equal(response.status(),200)
    let target
    for(let i=0;i<100 && !target;i++) {
      for(const f of page.frames()) if ((await f.locator('canvas.ewr-sheettable').count())>0) target=f
      if(!target) await sleep(500)
    }
    assert(target,'Excel canvas did not load')
    await sleep(2500)
    await mode(target,'dark')
    const popupAction=await action(app,page,'live-'+kind)
    result.toolbarPopup=await popupAction.metrics()
    assert(result.toolbarPopup.connected)
    await popupAction.screenshot()
    await popupAction.pointer('mousePressed','#peek')
    await mode(target,'original')
    const held=await shot(page,prefix+'-held')
    await popupAction.pointer('mouseReleased','#peek')
    await mode(target,'dark')
    await popupAction.close()
    const popup=await open(page)
    await sleep(350)
    result.frame=await target.evaluate(()=>({
      host:location.hostname,path:location.pathname,canvases:document.querySelectorAll('canvas.ewr-sheettable').length,
      mode:document.documentElement.dataset.cellduskMode,filter:getComputedStyle(document.documentElement).filter,
      base:document.baseURI===location.href,defs:document.querySelectorAll('svg[data-celldusk-defs]').length
    }))
    result.connected=!(await popup.locator('#context').isVisible())
    const boxes=[]
    for (const canvas of await target.locator('canvas.ewr-sheettable').all()) {
      const box=await canvas.boundingBox()
      if (box) boxes.push(box)
    }
    result.area=boxes.sort((a,b)=>b.width*b.height-a.width*a.height)[0]
    const ribbon=await target.locator('#Ribbon').first().count()?await target.locator('#Ribbon').first().boundingBox():null
    result.ribbonBox=ribbon
    console.log(kind,info.browser,result.frame,result.connected,result.area)
    await shot(popup,prefix+'-popup')
    const dark=await shot(page,prefix+'-dark')
    await mode(target,'dark')
    await set(popup,'original')
    await mode(target,'original')
    const original=await shot(page,prefix+'-original')
    await set(popup,'ribbon')
    await mode(target,'ribbon')
    const limited=await shot(page,prefix+'-ribbon')
    await set(popup,'dark')
    await mode(target,'dark')
    const again=await shot(page,prefix+'-again')
    for (const [view,img] of Object.entries({original,dark,limited,again})) result[view]=sample(img,result.area)
    result.grid=difference(original,limited,result.area)
    result.hold=difference(original,held,result.area)
    result.reapplied=difference(dark,again,result.area)
    if(ribbon?.width && ribbon.height)result.toolbar=difference(original,limited,ribbon)
    console.log(kind,result.original,result.dark,result.grid,result.toolbar,result.reapplied)
    assert(result.connected,'No popup connection')
    assert(result.original.light>50 && result.dark.light<result.original.light/3,'The real sheet should be dark')
    assert(result.grid.percent<0.5,'Ribbon should keep the sheet intact')
    assert(result.hold.percent<0.5,'Hold should restore the original colors')
    if (result.toolbar) assert(result.toolbar.percent>65,'Ribbon should affect the toolbar')
    assert(result.reapplied.percent<0.5)
    assert.deepEqual(errors,[])
    result.pass=true
  } finally {await report(prefix,result);await context.close()}
}
