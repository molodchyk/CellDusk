import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const get=async path=>(await readFile(path,'utf8')).replaceAll('\r\n','\n')
const base='build/chrome/'
const data=async (name,mime='image/png')=>'data:'+mime+';base64,'+(await readFile(base+name)).toString('base64')
const font=await data('fonts/inter-latin-wght-normal.woff2','font/woff2')
const fonts='@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url("'+font+'") format("woff2")}'
const mark=await data('assets/mark.png')
const code=await get(base+'popup.js')
const css=await get(base+'popup.css')
const popup=(await get(base+'popup.html'))
  .replace('<link rel="icon" href="assets/icon-32.png">','')
  .replace('<link rel="stylesheet" href="fonts.css">',()=>'<style>'+fonts+'</style>')
  .replace('<link rel="stylesheet" href="popup.css">',()=>'<style>'+css+'</style>')
  .replace('assets/mark.png',mark)
  .replace('<script type="module" src="popup.js"></script>','')
  .replace('</body>',()=>'<script>((chrome)=>{\n'+code+'\n})(parent.previewAdapter)</script></body>')

const js=await build({entryPoints:['example/preview.js'],bundle:true,format:'iife',target:'chrome124',
  write:false,charset:'utf8',define:{PANEL_HTML:JSON.stringify(popup),MESSAGES:JSON.stringify(JSON.parse(await get(base+'_locales/en/messages.json')))}})
const contents=(await get('example/preview.html')).replace('FONT_STYLES',()=>fonts).replaceAll('MARK_DATA',()=>mark)
  .replace('PREVIEW_SCRIPT',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
const thirdParty=await get(base+'THIRD_PARTY.txt')
const result=contents+'\n<!--\nCellDusk, GPL-3.0-only. Source and license at https://github.com/molodchyk/CellDusk\n'+thirdParty.replaceAll('--','- -')+'\n-->\n'
await mkdir('dist',{recursive:true})
const name='dist/CellDusk.html'
await writeFile(name,result)
assert.equal(await get(name),result)
console.log(name,Buffer.byteLength(result),'bytes, SHA-256',createHash('sha256').update(result).digest('hex'))
