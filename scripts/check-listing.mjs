import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const root='store-listing/chrome-web-store'
const localeNames=(await readdir('_locales')).sort()
const digest=b=>createHash('sha256').update(b).digest('hex')
const files=[]
async function check(file,width,height,opaque=true){
  const payload=await readFile(file)
  const image=PNG.sync.read(payload)
  assert.equal(image.width,width,file)
  assert.equal(image.height,height,file)
  if(opaque)assert(payload[25]===2&&payload[24]===8,'24-bit RGB PNG required '+file)
  let min=255,max=0
  for(let i=0;i<image.data.length;i+=40){min=Math.min(min,image.data[i]);max=Math.max(max,image.data[i])}
  assert(max-min>120,'low visual range '+file)
  const sha256=digest(payload)
  files.push({file,width,height,bytes:payload.length,sha256})
  return sha256
}
await check('assets/icon-128.png',128,128,false)
await check(root+'/media/small-promo.png',440,280)
await check(root+'/media/marquee.png',1400,560)
const shared=new Set(),distinct=new Set()
const localeData={}
for(const locale of localeNames) {
  const values=JSON.parse(await readFile('_locales/'+locale+'/messages.json','utf8'))
  const desc=(await readFile(root+'/listing/'+locale+'.txt','utf8')).trim().replaceAll('\r\n','\n')
  assert(desc.length>300&&desc.length<=16000)
  assert(desc.includes('CellDusk')&&desc.includes('Excel')&&desc.includes('Microsoft'))
  assert(!desc.includes('__MSG_')&&!desc.includes('\uFFFD')&&!desc.includes('TODO'))
  const path=join(root,'media','screenshots',locale)
  const paths=(await readdir(path)).sort()
  assert.deepEqual(paths,['01-dark.png','02-ribbon.png','03-compare.png','04-pine.png','05-black.png'])
  for(const name of paths) {
    const sha=await check([root,'media','screenshots',locale,name].join('/'),1280,800)
    if(name.startsWith('05'))shared.add(sha)
    else distinct.add(sha)
  }
  localeData[locale]={name:values.name.message,summary:values.description.message,characters:desc.length,sha256:digest(desc)}
}
assert.equal(shared.size,1,'workbook-only view should be the same in every locale')
assert.equal(distinct.size,4*localeNames.length,'check for an untranslated or repeated popup')
assert.equal(Object.keys(localeData).length,new Set(Object.values(localeData).map(l=>l.sha256)).size)
const fields=(await readFile('docs/chrome-web-store-privacy-form.md','utf8')).trim()
const reviewer=(await readFile('docs/reviewer.txt','utf8')).replaceAll('\r\n','\n').trim()
assert(reviewer.length<=500,'Chrome limits Additional instructions to 500 characters')
const expected='https://raw.githubusercontent.com/molodchyk/CellDusk/main/example/Projects.xlsx'
assert(reviewer.includes('https://view.officeapps.live.com/op/view.aspx?src='+encodeURIComponent(expected)))
assert(fields.includes('remote_code:\nno')&&fields.includes('https://github.com/molodchyk/CellDusk/blob/main/PRIVACY.md'))
await mkdir('build/checks',{recursive:true})
await writeFile('build/checks/listing.json',JSON.stringify({localeData,files},null,2)+'\n')
console.log(Object.keys(localeData).length,'descriptions and',files.length,'images passed')
