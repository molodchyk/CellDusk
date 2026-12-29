/** Capture the actual extension, its popup and our synthetic public workbook.
 * The Office renderer and native action are separate surfaces in headless mode.
 * Place the popup capture over the sheet at a readable scale with a browser shadow.
 */
import {launch,sleep,set,mode,frames,shot,out,difference} from '../test/kit.mjs'
import {intercept,parent,sheet} from '../test/fixture.mjs'
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const localeNames=(await readdir('_locales')).sort()
const root='store-listing/chrome-web-store/media'
const sources=path.join(out,'store')
const kinds=['01-dark','02-ribbon','03-compare','04-pine','05-black']
const chosen=process.argv.slice(2)
const codes=chosen.filter(x=>localeNames.includes(x))
assert(chosen.every(x=>codes.includes(x)||x==='--offline'||x==='--promos'))
const sample='https://raw.githubusercontent.com/molodchyk/CellDusk/main/example/Projects.xlsx'
const url='https://view.officeapps.live.com/op/view.aspx?src='+encodeURIComponent(sample)
await mkdir(root,{recursive:true})
await mkdir(sources,{recursive:true})
async function choose(p,i) {
  if(i===1){await set(p,'navy');await set(p,'ribbon')}
  if(i===2) {
    await set(p,'dark')
    await set(p,'graphite')
    const r=await p.locator('#peek').boundingBox()
    await p.mouse.move(r.x+25,r.y+20)
    await p.mouse.down()
  }
  if(i===3){await p.mouse.up();await p.mouse.move(2,2);await set(p,'pine')}
  if(i===4)await set(p,'black')
  if(i!==2)await p.mouse.move(2,2)
  await frames(p)
  assert.equal(await p.locator('#preview').getAttribute('data-view'),['dark','ribbon','original','dark','dark'][i])
}
async function live(){
  const {context,open,errors}=await launch({viewport:{width:1280,height:800},live:true})
  try{
    const page=await context.newPage()
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
    assert.equal(response.status(),200)
    let target
    for(let i=0;i<100&&!target;i++){
      const frame=page.frames().find(f=>f.url().includes('xlviewerinternal.aspx'))
      if(frame && await frame.locator('canvas.ewr-sheettable').count())target=frame
      else await sleep(500)
    }
    assert(target,'Workbook is unavailable')
    await mode(target,'dark')
    // Let the Office title bar finish loading. Dismiss its transient teaching tip
    // by selecting the existing focused D6 cell in our read-only sample.
    await sleep(10000)
    await page.mouse.click(418,348)
    await page.keyboard.press('Escape')
    await page.mouse.move(4,4)
    await sleep(1800)
    const p=await open(page)
    await p.waitForFunction(()=>document.getElementById('context').hidden)
    const seen=[]
    for(const [i,name] of kinds.entries()){
      await choose(p,i)
      await mode(target,['dark','ribbon','original','dark','dark'][i])
      await sleep(300)
      const image=await shot(page,'store/'+name)
      seen.push(image)
    }
    const grid={x:70,y:206,width:715,height:450}
    const toolbar={x:8,y:52,width:792,height:69}
    const facts={url,checked:new Date().toISOString(),host:new URL(target.url()).hostname,
      grid:difference(seen[1],seen[2],grid),toolbar:difference(seen[1],seen[2],toolbar),
      dark:difference(seen[0],seen[2],grid)}
    console.log(facts)
    assert.equal(facts.grid.changed,0)
    assert(facts.toolbar.percent>85 && facts.dark.percent>85)
    assert.deepEqual(errors,[])
    await writeFile(path.join(sources,'workbook.json'),JSON.stringify(facts,null,2)+'\n')
  }finally{await context.close()}
}
const sourceFile=pathToFileURL(path.resolve('assets/celldusk-marquee.png')).href
const base64=data=>'data:image/png;base64,'+Buffer.from(data).toString('base64')
const asFile=async name=>base64(await readFile(name))
async function promo(page){
  const photo=await asFile(new URL(sourceFile))
  for(const [width,height,file] of [[440,280,'small-promo.png'],[1400,560,'marquee.png']]){
    await page.setViewportSize({width,height})
    await page.setContent('<style>body{margin:0}img{width:100%;height:100%;object-fit:cover;display:block}</style><img alt="" src="'+photo+'">')
    await page.locator('img').evaluate(img=>img.decode())
    await page.screenshot({path:path.join(root,file)})
  }
}
async function capture(code,stage){
  const locale=code==='en'?'en-US':code.replace('_','-')
  const {context,open,info,errors}=await launch({locale,density:2})
  const dir=path.join(root,'screenshots',code)
  await mkdir(dir,{recursive:true})
  try{
    const messages=JSON.parse(await readFile('_locales/'+code+'/messages.json','utf8'))
    assert.equal(info.name,messages.name.message)
    const network=await intercept(context)
    const {page}=await sheet(context,parent)
    const p=await open(page)
    await p.waitForFunction(()=>document.getElementById('context').hidden)
    await stage.setViewportSize({width:1280,height:800})
    for(const [i,name] of kinds.entries()){
      await choose(p,i)
      const popup=await p.locator('body').screenshot({animations:'disabled'})
      const actual=PNG.sync.read(popup)
      assert(actual.width===760&&actual.height<=1200)
      const sheetURL=await asFile(path.join(sources,name+'.png'))
      await stage.setContent('<!doctype html><style>body{margin:0;background:#11161d}img{display:block}#controls{position:absolute;top:82px;right:22px;width:440px;border-radius:11px;box-shadow:0 0 0 1px #526170,0 12px 32px #0007}</style>'+
        '<img src="'+sheetURL+'">'+(i===4?'':'<img id="controls" src="'+base64(popup)+'">'))
      await stage.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())))
      await stage.screenshot({path:path.join(dir,name+'.png')})
    }
    assert.deepEqual(network,[])
    assert.deepEqual(errors,[])
    console.log(code,kinds.length,'screenshots')
  }finally{await context.close()}
}
if(!chosen.includes('--offline')&&!chosen.includes('--promos'))await live()
const browser=await chromium.launch({channel:'chromium',headless:true})
try {
  const stage=await browser.newPage({offline:true})
  await promo(stage)
  if(!chosen.includes('--promos'))for(const code of codes.length?codes:localeNames)await capture(code,stage)
} finally {await browser.close()}
