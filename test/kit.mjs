import {chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'

export const dir = resolve(process.env.CELLDUSK_EXTENSION || 'build/chrome')
export const out = resolve(process.env.CELLDUSK_OUTPUT || 'output/browser')
export const sleep = ms => new Promise(resolve => setTimeout(resolve,ms))
export const write = async (name,obj) => writeFile(join(out,name+'.json'),JSON.stringify(obj,null,2)+'\n')
export async function launch({locale='en-US',profile='',dark=false,density=1,
    viewport={width:1440,height:900},live=false}={}) {
  await mkdir(out,{recursive:true})
  const context = await chromium.launchPersistentContext(profile,{
    headless:true,channel:'chromium',locale,viewport,deviceScaleFactor:density,colorScheme:dark?'dark':'light',
    args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--lang='+locale,'--disable-lcd-text',
      '--window-size='+viewport.width+','+viewport.height]
  })
  context.setDefaultTimeout(7500)
  const errors = []
  const attach = page => {
    page.on('pageerror',err=>{
      if(!live || err.stack?.includes('chrome-extension://')) errors.push(err.message.slice(0,200))
    })
    page.on('console',message=>{
      const text=message.text()
      if (text.startsWith('CellDusk') || ['error','warning'].includes(message.type()) &&
        message.location().url?.startsWith('chrome-extension:')) errors.push(text.slice(0,180))
    })
  }
  context.pages().forEach(attach)
  context.on('page',attach)
  try {
    const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker',{timeout:15000})
    const root=worker.url().replace(/worker\.js$/,'')
    assert.match(root,/^chrome-extension:\/\/[a-p]{32}\/$/)
    const info=await worker.evaluate(()=>({
      version:chrome.runtime.getManifest().version,language:chrome.i18n.getUILanguage(),
      name:chrome.runtime.getManifest().name,browser:navigator.userAgent.match(/Chrome\/[0-9.]+/)?.[0]
    }))
    async function open(sheet=null, width=380,height=600) {
      // Use the packaged popup as an extension page with the sheet tab active.
      const p=await context.newPage()
      await p.setViewportSize({width,height})
      if(sheet) await sheet.bringToFront()
      await p.goto(root+'popup.html')
      await p.locator('[data-saved=true]').waitFor()
      await p.evaluate(()=>document.fonts.ready)
      return p
    }
    const report=async (name,data)=>write(name,{info,errors,...data})
    return {context,worker,root,info,open,errors,report}
  } catch(e) { await context.close();throw e }
}
export async function set(page,value) {
  const selector='input[value="'+value+'"]'
  await page.locator(selector).click()
  await page.locator(selector+':checked').waitFor({state:'attached'})
  await page.locator('[data-saved=true]').waitFor()
}
export async function mode(page,value) {
  await page.waitForFunction(mode=>(document.documentElement.getAttribute('data-celldusk-mode')||'original')===mode,value)
  await frames(page)
}
export async function frames(page) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
}
export async function shot(page,name,opts={}) {
  const bytes=await page.screenshot({path:join(out,name+'.png'),animations:'disabled',...opts})
  return PNG.sync.read(bytes)
}
export function pixel(image,x,y) {
  const i = 4*(Math.floor(y)*image.width+Math.floor(x))
  return [...image.data.slice(i,i+3)]
}
export function sample(image,region) {
  const r=region || {x:0,y:0,width:image.width,height:image.height}
  const colors = new Map()
  let light=0,dark=0,total=0
  for(let y=Math.max(0,Math.ceil(r.y));y<Math.min(image.height,r.y+r.height);y+=2){
    for(let x=Math.max(0,Math.ceil(r.x));x<Math.min(image.width,r.x+r.width);x+=2) {
      const [red,g,b]=pixel(image,x,y)
      const l=.213*red+.715*g+.072*b
      if(l>220)light++
      if(l<67)dark++
      total++
      const hex=[red,g,b].map(n=>n.toString(16).padStart(2,'0')).join('')
      colors.set(hex,(colors.get(hex)||0)+1)
    }
  }
  assert(total)
  return {light:Math.round(light/total*1000)/10,dark:Math.round(dark/total*1000)/10,
    frequent:[...colors.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k])=>'#'+k)}
}
export function difference(a,b,r={x:0,y:0,width:a.width,height:a.height}) {
  let total=0,changed=0
  assert(a.width===b.width && a.height===b.height)
  for(let y=Math.max(0,Math.ceil(r.y));y<Math.min(a.height,r.y+r.height);y++) {
    for(let x=Math.max(0,Math.ceil(r.x));x<Math.min(a.width,r.x+r.width);x++) {
      const i=4*(y*a.width+x)
      total++
      if(a.data[i]!==b.data[i] || a.data[i+1]!==b.data[i+1] || a.data[i+2]!==b.data[i+2]) changed++
    }
  }
  return {total,changed,percent:Math.round(changed/total*10000)/100}
}
