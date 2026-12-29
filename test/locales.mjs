import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {launch,shot,sleep,set,frames} from './kit.mjs'
import {sheet,intercept,parent} from './fixture.mjs'
import {action} from './action.mjs'
const locales=(await readdir('_locales')).sort()
const failures=[]
function layout() {
  const clipped=[],lines=[]
  for(const node of document.querySelectorAll('button,label,h2,a,td,th,span,p,#currentTheme,footer,nav,header')){
    if(!node.offsetWidth)continue
    if(node.scrollWidth>node.clientWidth+1&&node.id!=='selected'&&node.tagName!=='SPAN')clipped.push(node.innerText.slice(0,40))
    if(node.matches('label,button,td,a,th,#currentTheme,h2,p')) {
      const r=node.getBoundingClientRect()
      if(r.left<0||r.right>innerWidth+1)clipped.push('bounds '+node.innerText.slice(0,24))
      if(node.matches('td[data-copy],.segments label,button')) {
        const text=node.querySelector('span')||node
        const range=document.createRange()
        range.selectNodeContents(text)
        if(node.innerText.trim() && range.getBoundingClientRect().height>25) lines.push(node.innerText)
        if(range.getBoundingClientRect().right>r.right+1 || range.getBoundingClientRect().left<r.left-1)
          clipped.push('text '+node.innerText)
      }
    }
  }
  if(document.documentElement.scrollWidth>innerWidth+1)clipped.push('root')
  return {width:innerWidth,height:Math.round(document.body.getBoundingClientRect().height),clipped,lines}
}
for(const code of (process.argv.slice(2).length?process.argv.slice(2):locales)) {
  assert(locales.includes(code))
  const locale=code==='en'?'en-US':code.replace('_','-')
  const strings=JSON.parse(await readFile('_locales/'+code+'/messages.json','utf8'))
  const app=await launch({locale})
  const {context,errors,open,info,report}=app
  const result={sizes:{},checks:[]}
  const prefix='popup-'+code
  try {
    assert.equal(info.name,strings.name.message)
    const blocked=await intercept(context)
    const {page}=await sheet(context,parent)
    const a=await action(app,page,code)
    result.action=await a.metrics()
    await a.screenshot()
    assert(result.action.width>=375 && result.action.width<=400,'action width '+result.action.width)
    assert(result.action.totalHeight<=result.action.height+1,'native height '+JSON.stringify(result.action))
    await a.close()
    const p=await open(page)
    await sleep(200)
    assert.equal(await p.locator('#save').innerText(),strings.saved.message)
    assert.equal(await p.locator('#currentTheme').innerText(),strings.graphite.message)
    assert.equal(await p.locator('#context').isVisible(),false)
    for (const [width,height] of [[380,600],[320,520],[360,580]]) {
      await p.setViewportSize({width,height})
      await frames(p)
      result.sizes[width]=await p.evaluate(layout)
      await shot(p,prefix+'-'+width,{fullPage:true})
    }
    await p.setViewportSize({width:380,height:600})
    await set(p,'ribbon')
    await shot(p,prefix+'-ribbon')
    await set(p,'original')
    await shot(p,prefix+'-original')
    await p.locator('#help').click()
    await p.evaluate(()=>document.fonts.ready)
    await shot(p,prefix+'-help',{fullPage:true})
    result.help=await p.evaluate(layout)
    for(const node of await p.locator('[data-copy]').all()) {
      const key=await node.getAttribute('data-copy')
      assert.equal(await node.textContent(),strings[key].message)
      result.checks.push(key)
    }
    for(const value of [...Object.values(result.sizes),result.help]) assert.deepEqual(value.clipped,[],code+' '+value.clipped.join(','))
    assert(result.sizes[380].height<=600)
    assert.deepEqual(blocked,[])
    assert.deepEqual(errors,[])
    result.pass=true
    console.log('PASS',code,result.action.width+'x'+result.action.height,result.sizes[380].height,result.help.height,JSON.stringify([result.sizes[380].lines,result.sizes[320].lines]))
  } catch(e) {failures.push(code);console.error(code,String(e.message).slice(0,290))}
  finally {await report('locale-'+code,result);await context.close()}
}
assert.deepEqual(failures,[])
