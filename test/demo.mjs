import {chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {mkdtemp,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {set,shot,frames,out,write} from './kit.mjs'
import assert from 'node:assert/strict'
const profile=await mkdtemp(join(tmpdir(),'celldusk-demo-'))
const url=pathToFileURL(resolve('dist/CellDusk.html')).href
const result={network:[],errors:[],screens:[]}
await mkdir(out,{recursive:true})
for (const run of [1,2]) {
  const b=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,viewport:{width:1440,height:940},locale:'en-US',offline:true})
  b.setDefaultTimeout(5800)
  try {
    await b.route(/^https?:/,r=>{result.network.push(new URL(r.request().url()).hostname);return r.abort()})
    b.on('console',m=>{if(['warning','error'].includes(m.type()))result.errors.push(m.text().slice(0,200))})
    async function open(){
      const page=await b.newPage()
      page.on('pageerror',e=>result.errors.push(e.message.slice(0,160)))
      await page.goto(url)
      const panel=page.frameLocator('#panel')
      await panel.locator('[data-saved=true]').waitFor()
      await page.evaluate(()=>document.fonts.ready)
      await frames(page)
      return {page,panel}
    }
    const {page,panel}=await open()
    if(run===1){
      for(const width of [1440,1024,886,768,390,320]) {
        await page.setViewportSize({width,height:width>=886?940:860})
        await frames(page)
        const stats=await page.evaluate(()=>{
          const panel=document.querySelector('#panel').contentDocument
          return {
            width:innerWidth,outerOverflow:document.documentElement.scrollWidth-innerWidth,
            innerOverflow:panel.documentElement.scrollWidth-panel.documentElement.clientWidth,
            cells:[...document.querySelectorAll('td,th')].filter(n=>n.offsetWidth&&n.scrollWidth>n.clientWidth+1&&n.id!=='active').map(n=>n.textContent)
          }
        })
        result.screens.push(stats)
        await shot(page,'preview-'+width,{fullPage:true})
      }
      await page.setViewportSize({width:1440,height:940})
      await set(panel,'navy')
      await page.locator('#book[data-theme=navy]').waitFor()
      const rect=await panel.locator('#peek').boundingBox()
      await page.mouse.move(rect.x+22,rect.y+18)
      await page.mouse.down()
      await page.locator('#book[data-view=original]').waitFor()
      await shot(page,'preview-compare')
      await page.mouse.up()
      await page.locator('#book[data-view=dark]').waitFor()
      const second=await open()
      await second.page.locator('#book[data-theme=navy]').waitFor()
      await Promise.all([set(panel,'ribbon'),set(second.panel,'pine')])
      for(const check of [page,second.page])await check.locator('#book[data-view=ribbon][data-theme=pine]').waitFor()
    }else{
      await page.locator('#book[data-view=ribbon][data-theme=pine]').waitFor()
      assert.equal(await panel.locator('input[name=mode]:checked').inputValue(),'ribbon')
      assert.equal(await panel.locator('input[name=theme]:checked').inputValue(),'pine')
      await panel.locator('#reset').click()
      await page.locator('#book[data-view=dark][data-theme=graphite]').waitFor()
      result.reopened=true
    }
    assert.deepEqual(result.network,[])
    assert.deepEqual(result.errors,[])
  }finally{await b.close();await write('preview',result);if(result.errors.length)console.log(result.errors)}
}
console.log(result)
for(const s of result.screens) {
  assert(s.innerOverflow<=1 && s.outerOverflow<=1)
  assert.deepEqual(s.cells,[])
}
