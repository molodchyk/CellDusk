import assert from 'node:assert/strict'
import {launch,mode,frames,sleep,shot,sample,difference,set,pixel} from './kit.mjs'
import {sheet,intercept,parent,view,grid,toolbar,host,insertGrid} from './fixture.mjs'
import {PALETTES} from '../src/colors.js'
import {KEY,DEFAULTS} from '../src/settings.js'
const app=await launch()
const {context,report,open,worker,errors}=app
const storage=()=>worker.evaluate(()=>chrome.storage.local.get(null))
const result={themes:{},hosts:[],checks:[]}
function pass(what) {result.checks.push(what);console.log('PASS',what)}
try {
  const unexpected=await intercept(context)
  const {page,frame}=await sheet(context,parent)
  const popup=await open(page)
  const viewState=()=>popup.locator('#preview').getAttribute('data-view')
  const waitSave=async()=>popup.locator('[data-saved=true]').waitFor()
  await popup.waitForFunction(()=>document.getElementById('context').hidden)
  await shot(popup,'default')
  assert.equal(await viewState(),'dark')
  assert.deepEqual(await storage(),{})
  assert.equal(await page.locator('[data-celldusk-mode]').count(),0)
  assert.equal(await frame.locator('svg[data-celldusk-defs]').count(),1)
  pass('workbook inside a cross-origin frame, untouched outer page')
  const originalCanvas=await frame.evaluate(()=>document.querySelector('canvas').toDataURL())
  const dark=await shot(page,'dark')
  await set(popup,'original')
  await mode(frame,'original')
  const original=await shot(page,'original')
  assert(await popup.locator('#peek').isDisabled())
  await set(popup,'ribbon')
  await mode(frame,'ribbon')
  const ribbon=await shot(page,'ribbon')
  result.grid=difference(original,ribbon,grid)
  result.toolbar=difference(original,ribbon,toolbar)
  result.full=difference(original,dark,grid)
  assert.equal(result.grid.changed,0)
  assert.equal(result.toolbar.percent,100)
  assert.equal(result.full.percent,100)
  assert.equal(await frame.evaluate(()=>document.querySelector('canvas').toDataURL()),originalCanvas)
  pass('original grid, ribbon-only and full-color matrix, canvas unchanged')
  await set(popup,'dark')
  for(const [name,colors] of Object.entries(PALETTES)) {
    await set(popup,name)
    await mode(frame,'dark')
    const img=await shot(page,'theme-'+name)
    result.themes[name]=sample(img,grid)
    const actual=pixel(img,170,235)
    const expected=[1,3,5].map(i=>parseInt(colors.paper.slice(i,i+2),16))
    assert.deepEqual(actual,expected)
    assert.equal(await popup.locator('#preview').getAttribute('data-theme'),name)
    assert.equal(await frame.evaluate(()=>document.querySelector('canvas').toDataURL()),originalCanvas)
  }
  pass('all four rendered palettes match the declared paper RGB values')
  await page.emulateMedia({media:'print'})
  await frames(page)
  assert.equal(await frame.locator('html').evaluate(el=>getComputedStyle(el).filter),'none')
  const printed=await shot(page,'print')
  assert.equal(difference(original,printed,grid).changed,0)
  await page.emulateMedia({media:'screen',forcedColors:'active'})
  await mode(frame,'original')
  assert.equal(await frame.locator('html').evaluate(el=>getComputedStyle(el).filter),'none')
  await popup.emulateMedia({forcedColors:'active'})
  await popup.locator('#peek:disabled').waitFor()
  assert(await popup.locator('#peek').isDisabled())
  await shot(popup,'forced')
  await popup.emulateMedia({forcedColors:'none'})
  await popup.locator('#peek:enabled').waitFor()
  await page.emulateMedia({forcedColors:'none'})
  await mode(frame,'dark')
  pass('printing and forced colors suspend darkening')
  await popup.locator('#follow').click()
  await waitSave()
  await mode(frame,'original')
  assert.equal(await viewState(),'original')
  await page.emulateMedia({colorScheme:'dark'})
  await popup.emulateMedia({colorScheme:'dark'})
  await mode(frame,'dark')
  await popup.waitForFunction(()=>document.querySelector('#preview').dataset.view==='dark')
  await page.emulateMedia({colorScheme:'light'})
  await popup.emulateMedia({colorScheme:'light'})
  await mode(frame,'original')
  await set(popup,'dark')
  await mode(frame,'dark')
  assert.equal((await storage())[KEY].follow,false)
  pass('follow system transitions and explicit manual override')
  await popup.locator('#reset').click()
  await waitSave()
  const after=(await storage())[KEY]
  assert.deepEqual(after,{...DEFAULTS,rev:after.rev})
  await popup.locator('#help').click()
  await shot(popup,'help')
  assert(await popup.locator('#helpPanel').isVisible())
  assert.equal(await popup.locator('#helpPanel nav a').count(),3)
  await popup.keyboard.press('Escape')
  assert(await popup.locator('#controls').isVisible())
  assert(await popup.locator('#help').evaluate(el=>document.activeElement===el))
  pass('reset, help, close by Escape and focus restoration')
  await frame.locator('#edit').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('725')
  await frame.locator('#copy').click()
  assert.equal(await frame.evaluate(()=>window.fixtureSelection),'725')
  const afterEdit=await frame.evaluate(()=>document.querySelector('canvas').toDataURL())
  assert.notEqual(afterEdit,originalCanvas)
  await set(popup,'navy')
  await mode(frame,'dark')
  assert.equal(await frame.evaluate(()=>document.querySelector('canvas').toDataURL()),afterEdit)
  assert.equal(await frame.locator('#cell').inputValue(),'725')
  await insertGrid(frame)
  await mode(frame,'dark')
  assert.equal(await frame.locator('[data-celldusk-defs]').count(),1)
  assert.deepEqual(pixel(await shot(page,'new-grid'),170,235),[13,32,52])
  pass('typing, text selection and re-rendered grid in simulated editor')
  const cases=[
    [view,true],
    ['https://excel.officeapps.live.com/x/_layouts/xlviewerinternal.aspx?edit=1',true],
    ['https://officeapps.live.com/x/_layouts/xlviewerinternal.aspx',true],
    ['https://eu.excel.officeapps.live.com/x/StaticLoad.aspx',true],
    ['https://excel.officeapps.live.com/suite/StaticLoad.aspx?kind=view',true],
    ['https://excel.officeapps.live.com/auth/login',false],
    [host+'/other',false],
    ['https://word.officeapps.live.com/x/_layouts/other.aspx',false],
    ['https://excel.officeapps.live.com.example.test/x/',false],
    ['https://notexcel.officeapps.live.com/x/',false],
    ['https://excel.cloud.microsoft/',false],
    ['https://example.test/x/',false],
    ['http://excel.officeapps.live.com/x/_layouts/xlviewerinternal.aspx',false]
  ]
  for(const [url,enabled] of cases){
    const s=await sheet(context,url,enabled?'dark':null)
    await frames(s.frame)
    const actual=await s.frame.locator('html').getAttribute('data-celldusk-mode')
    assert.equal(actual,enabled?'dark':null,url)
    assert.equal(await s.frame.locator('[data-celldusk-defs]').count(),enabled?1:0,url)
    result.hosts.push({url,enabled})
    await s.page.close()
  }
  const empty=await context.newPage()
  await empty.goto(view)
  await sleep(250)
  assert.equal(await empty.locator('[data-celldusk-mode],[data-celldusk-defs]').count(),0)
  await empty.close()
  pass('host, scheme, path and workbook checks, including negative cases')
  const second=await open(page)
  const before=await storage()
  await Promise.all([set(popup,'ribbon'),set(second,'pine')])
  const latest=await storage()
  assert.equal(latest[KEY].rev,before[KEY].rev+2)
  assert.equal(latest[KEY].mode,'ribbon')
  assert.equal(latest[KEY].theme,'pine')
  for(const p of [popup,second]){
    await p.locator('[value="ribbon"]:checked').waitFor({state:'attached'})
    await p.locator('[value="pine"]:checked').waitFor({state:'attached'})
  }
  const keys=Object.keys(latest[KEY]).sort()
  assert.deepEqual(keys,Object.keys(DEFAULTS).sort())
  assert.deepEqual(Object.keys(latest),[KEY])
  pass('concurrent popup edits, settings only, no workbook identifiers')
  await second.close()
  await popup.evaluate(()=>{
    const send=chrome.runtime.sendMessage.bind(chrome.runtime)
    let once=true
    chrome.runtime.sendMessage=(...args)=>{
      if(!once)return send(...args)
      once=false
      return Promise.reject(Error('test interruption'))
    }
  })
  await popup.locator('[value="graphite"]').click()
  await popup.locator('[data-saved=false]').waitFor()
  assert.deepEqual(await storage(),latest)
  assert(await popup.locator('#reset').isHidden())
  assert(await popup.locator('#retry').isVisible())
  await shot(popup,'unsaved')
  await popup.locator('#retry').click()
  await waitSave()
  assert.equal((await storage())[KEY].theme,'graphite')
  pass('honest unsaved state, retry and read-back')
  const burst=await open(page)
  await burst.evaluate(()=>{
    // Force the first reply to arrive much later than a user can close the popup.
    const send=chrome.runtime.sendMessage.bind(chrome.runtime)
    chrome.runtime.sendMessage=(...args)=>send(...args).then(reply=>new Promise(r=>setTimeout(()=>r(reply),2000)))
    document.querySelector('[value=dark]').click()
    document.querySelector('[value=navy]').click()
    document.querySelector('[value=black]').click()
  })
  await burst.close()
  await popup.locator('input[value=black]:checked').waitFor({state:'attached'})
  await mode(frame,'dark')
  assert.equal((await storage())[KEY].theme,'black')
  pass('close immediately after multiple edits with delayed receipts')
  assert.deepEqual(unexpected,[])
  assert.deepEqual(errors,[])
  pass('no network calls beyond intercepted test documents and no extension errors')
  result.pass=true
}finally{await report('browser',result);await context.close()}
