import {createHash} from 'node:crypto'
import {readFile,mkdir,readdir,writeFile, lstat} from 'node:fs/promises'
import path from 'node:path'
import {build} from 'esbuild'
import JSZip from 'jszip'
import assert from 'node:assert/strict'

const text = async name => (await readFile(name,'utf8')).replaceAll('\r\n','\n')
const json = async name => JSON.parse(await text(name))
const manifest = await json('manifest.json')
const {version} = manifest
assert.equal(version,(await json('package.json')).version)
const sha = data => createHash('sha256').update(data).digest('hex')
const files = new Map()
const add = (name,data) => files.set(name,Buffer.from(data))

for (const name of ['manifest.json','display.css','popup.html','popup.css']) add(name,await text(name))
for (const name of new Set([...Object.values(manifest.icons),'assets/mark.png'])) add(name,await readFile(name))
for (const name of ['popup','display','worker']) {
  const bundle = await build({entryPoints:['src/'+name+'.js'],bundle:true,format:'iife',platform:'browser',
    target:'chrome'+manifest.minimum_chrome_version,write:false,legalComments:'none',charset:'utf8'})
  add(name+'.js',bundle.outputFiles[0].contents)
}
const locales = (await readdir('_locales')).sort()
const reference = Object.keys(await json('_locales/en/messages.json')).sort()
for (const locale of locales) {
  const name = '_locales/'+locale+'/messages.json'
  const messages = await json(name)
  assert.deepEqual(Object.keys(messages).sort(), reference, locale+' translation keys')
  for (const [k,v] of Object.entries(messages)) assert(v.message?.trim(),locale+' '+k)
  assert(messages.name.message.length<=75 && messages.description.message.length<=132,locale+' store limits')
  add(name,await text(name))
}
const inter = 'node_modules/@fontsource-variable/inter/'
const ranges = await json(inter+'unicode.json')
const css=[]
for (const group of ['cyrillic-ext','cyrillic','greek-ext','greek','vietnamese','latin-ext','latin']) {
  const name='inter-'+group+'-wght-normal.woff2'
  assert(ranges[group])
  add('fonts/'+name,await readFile(inter+'files/'+name))
  css.push('@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url("fonts/'+name+'") format("woff2");unicode-range:'+ranges[group]+'}')
}
add('fonts.css',css.join('\n')+'\n')
add('LICENSE.txt',await text('LICENSE'))
add('THIRD_PARTY.txt','Inter variable font\n\n'+await text(inter+'LICENSE')+'\n\nLucide icons\n\n'+await text('node_modules/lucide/LICENSE'))

const dir = 'build/chrome'
const destination = 'dist/celldusk-'+version+'.zip'
const zip = new JSZip()
for (const folder of [dir,'build/checks','dist']) await mkdir(folder,{recursive:true})
const names = [...files.keys()].sort()
// Fail on stale/unexpected files rather than shipping a different unpacked build.
const old = await readdir(dir,{recursive:true})
for (const item of old) {
  const stat=await lstat(path.join(dir,item))
  assert(!stat.isSymbolicLink() && (stat.isDirectory() || names.includes(item.replaceAll('\\','/'))),'Check unexpected file in '+dir+': '+item)
}
for (const name of names) {
  await mkdir(path.dirname(path.join(dir,name)),{recursive:true})
  const data = files.get(name)
  await writeFile(path.join(dir,name),data)
  zip.file(name,data,{date:new Date('2000-01-01T00:00:00Z'),createFolders:false,unixPermissions:0o100644})
}
const bytes = await zip.generateAsync({type:'nodebuffer',platform:'UNIX',compression:'DEFLATE',compressionOptions:{level:9}})
await writeFile(destination,bytes)
const checked=await JSZip.loadAsync(await readFile(destination),{checkCRC32:true})
assert.deepEqual(Object.keys(checked.files).sort(),names)
const inventory = []
for(const name of names) {
  const unpacked=await checked.file(name).async('nodebuffer')
  assert(unpacked.equals(files.get(name)) && unpacked.equals(await readFile(path.join(dir,name))),name)
  inventory.push({name,bytes:unpacked.length,sha256:sha(unpacked)})
}
const meta={version,locales,destination,bytes:bytes.length,sha256:sha(bytes)}
await writeFile('build/checks/package.json',JSON.stringify({...meta,inventory},null,2)+'\n')
console.log(destination,meta.bytes,'bytes,',names.length,'files,',locales.length,'languages, SHA-256',meta.sha256)
