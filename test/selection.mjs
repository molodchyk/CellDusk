/** Optional live test. Both disposable browser profiles use our public, read-only sample. */
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {launch,mode,shot,difference,out,sleep,write} from './kit.mjs'
import {action} from './action.mjs'

const source='https://raw.githubusercontent.com/molodchyk/CellDusk/main/example/Projects.xlsx'
const url='https://view.officeapps.live.com/op/view.aspx?src='+encodeURIComponent(source)
const viewport={width:1280,height:800}
const grid={x:70,y:206,width:715,height:450}
const selection={x:355,y:320,width:444,height:211}
const route=[['D6',418,348],['E6',508,348],['F6','ArrowRight'],['F7','ArrowDown'],
  ['G7','ArrowRight'],['G11',728,508],['D6',418,348]]
const clean=[]
const result={checked:new Date().toISOString(),url,steps:[]}
await mkdir(out,{recursive:true})

async function move(page,x,y) {
  if(typeof x==='string')await page.keyboard.press(x)
  else {
    await page.mouse.move(x,y)
    await page.mouse.click(x,y,{delay:90})
    await page.mouse.move(5,5)
  }
}

async function exercise(baseline) {
  const app=baseline?{
    context:await chromium.launchPersistentContext('',{channel:'chromium',headless:true,
      viewport,locale:'en-US',args:['--disable-lcd-text','--window-size=1280,800']})
  }:await launch({viewport,live:true})
  const {context,info,errors}=app
  try {
    if(!baseline){result.info=info;result.errors=errors}
    const page=context.pages()[0]
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
    assert.equal(response.status(),200)
    let target
    for(let i=0;i<100&&!target;i++){
      const frame=page.frames().find(f=>f.url().includes('xlviewerinternal.aspx'))
      if(frame && await frame.locator('canvas.ewr-sheettable').count())target=frame
      else await sleep(500)
    }
    assert(target,'Expected the public Excel viewer')
    const name=target.locator('#FormulaBar-NameBox-input')
    await mode(target,baseline?'original':'dark')
    await name.waitFor({state:'visible',timeout:12000})
    // Excel displays the grid before its initial tooltips and input layer have settled.
    await sleep(10000)
    await move(page,418,348)
    await page.keyboard.press('Escape')
    for(const style of baseline?['clean']:['dark','original','ribbon']) {
      const expected=baseline?'original':style
      if(!baseline&&style!=='dark'){
        const popup=await action(app,page,'selection-'+style)
        try {
          assert((await popup.metrics()).connected)
          await popup.click('[value="'+style+'"]')
          await mode(target,style)
        } finally {await popup.close()}
      }
      await page.bringToFront()
      await mode(target,expected)
      let initial,previous
      for(const [i,[cell,x,y]] of route.entries()){
        await move(page,x,y)
        await sleep(600)
        for(let j=0;j<20&&await name.inputValue()!==cell;j++)await sleep(250)
        await mode(target,expected)
        const image=await shot(page,'selection-'+style+'-'+i+'-'+cell)
        const active=await name.inputValue()
        const step={style,cell,active,input:typeof x==='string'?x:'pointer'}
        result.steps.push(step)
        assert.equal(active,cell,'Check the viewer layout and focus in '+style+' at '+cell)
        if(previous) {
          step.selectionChange=difference(image,previous,selection).changed
          assert(step.selectionChange>=120,'Selection should move in '+style)
        } else initial=image
        if(baseline)clean.push(image)
        else {
          const comparison=difference(image,clean[i],grid)
          step.comparedToClean=comparison
          if(style==='dark')assert(comparison.percent>95,'Worksheet should be dark')
          else assert(comparison.percent<0.5,'Worksheet should retain original colors')
        }
        if(i===route.length-1){
          step.roundTrip=difference(image,initial,grid)
          assert(step.roundTrip.percent<0.5,'Final selection should match the first')
        }
        previous=image
      }
      console.log(style,route.length,'verified positions')
    }
    if(!baseline)assert.deepEqual(errors,[])
  } finally {await context.close()}
}

try {
  await exercise(true)
  await exercise(false)
  result.pass=true
} finally {await write('selection',result)}
