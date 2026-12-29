import assert from 'node:assert/strict'
import {launch,shot,set,frames} from './kit.mjs'
import {sheet,intercept,parent} from './fixture.mjs'
import {readFile} from 'node:fs/promises'
const {context,open,errors,report}=await launch()
const results=[]
try{
  const blocked=await intercept(context)
  const {page}=await sheet(context,parent)
  const p=await open(page)
  // Run the audit in the test document's isolated local browser, never in the release build.
  const cdp=await context.newCDPSession(p)
  const loaded=await cdp.send('Runtime.evaluate',{expression:await readFile('node_modules/axe-core/axe.min.js','utf8')})
  assert(!loaded.exceptionDetails)
  async function audit(name){
    await frames(p)
    const findings=await p.evaluate(async()=>{
      const {violations,passes}=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}})
      return {rules:passes.length,violations:violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>[n.target,n.failureSummary])}))}
    })
    results.push({name,...findings})
    console.log(name,findings.rules,'passes',findings.violations.map(x=>x.id))
  }
  await audit('graphite')
  await p.keyboard.press('Tab')
  assert.equal(await p.evaluate(()=>document.activeElement.id),'help')
  await p.keyboard.press('Tab')
  assert.equal(await p.evaluate(()=>document.activeElement.value),'dark')
  await shot(p,'keyboard')
  await p.keyboard.press('ArrowRight')
  await p.locator('input[value=ribbon]:checked').waitFor({state:'attached'})
  await audit('ribbon')
  await set(p,'original')
  await audit('original')
  await set(p,'dark')
  for(const theme of ['navy','pine','black']){await set(p,theme);await audit(theme)}
  await p.locator('#follow').click()
  await audit('system')
  await p.locator('#help').click()
  await audit('help')
  assert.deepEqual(blocked,[])
  assert.deepEqual(errors,[])
  assert.equal(results.flatMap(r=>r.violations).length,0)
} finally {await report('accessibility',{results});await context.close()}
