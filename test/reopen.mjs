import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {launch,mode,set} from './kit.mjs'
import {sheet,intercept,parent} from './fixture.mjs'
import {KEY} from '../src/settings.js'

// Two full starts. This test never accepts an existing profile as input.
const profile=await mkdtemp(join(tmpdir(),'celldusk-reopen-'))
let expected,prior
for(const run of [1,2]) {
  const {context,worker,open,root,errors,report}=await launch({profile,dark:true})
  const blocked=await intercept(context)
  try {
    const {page,frame}=await sheet(context,parent,run===1?'dark':'ribbon')
    const p=await open(page)
    const snapshot=()=>worker.evaluate(()=>chrome.storage.local.get(null))
    if (run===1) {
      prior=root
      assert.deepEqual(await snapshot(),{})
      await set(p,'pine')
      await set(p,'ribbon')
      await p.locator('#follow').click()
      await p.locator('[data-saved=true]').waitFor()
      await mode(frame,'ribbon')
      await p.close()
      expected=await snapshot()
      assert.deepEqual(expected,{[KEY]:{mode:'ribbon',theme:'pine',last:'ribbon',follow:true,rev:3}})
    } else {
      assert.equal(root,prior)
      assert.deepEqual(await snapshot(),expected)
      assert.equal(await p.locator('input[name=mode]:checked').inputValue(),'ribbon')
      assert.equal(await p.locator('input[name=theme]:checked').inputValue(),'pine')
      assert(await p.locator('#follow').isChecked())
      await page.emulateMedia({colorScheme:'light'})
      await mode(frame,'original')
      await page.emulateMedia({colorScheme:'dark'})
      await mode(frame,'ribbon')
      assert.deepEqual(await snapshot(),expected)
    }
    assert.deepEqual(errors,[])
    assert.deepEqual(blocked,[])
    await report('reopen-'+run,{pass:true,run,expected})
    console.log('PASS',run===1?'stored before browser shutdown':'recovered in a new browser process',expected)
  } finally {await context.close()}
}
