// Generate standard extension sizes from the original transparent glyph.
// Area sampling retains the small gaps between cells at toolbar sizes.
import {PNG} from 'pngjs'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const glyph = PNG.sync.read(await readFile('assets/celldusk.png'))
assert.equal(glyph.height,glyph.width)
const {width:w, data} = glyph
const sizes = [16,32,48,128,256]
await mkdir('assets',{recursive:true})
for (const size of sizes) {
  const dst=new PNG({width:size,height:size})
  const n=12, tile=size!==256
  const scale=tile?1:.81
  const step=w*scale/size
  const start=(w-w*scale)/2
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const sums=[0,0,0,0]
    for(let b=0;b<n;b++) for(let a=0;a<n;a++) {
      const px=x+(a+.5)/n, py=y+(b+.5)/n
      const k=4*(Math.floor(start+py*step)*w+Math.floor(start+px*step))
      const alpha=data[k+3]/255
      const radius=size*.213, inner=size/2-radius
      const dx=Math.max(0,Math.abs(px-size/2)-inner)
      const dy=Math.max(0,Math.abs(py-size/2)-inner)
      const paper=tile&&Math.hypot(dx,dy)<=radius?1-alpha:0
      for(let c=0;c<3;c++) sums[c]+=data[k+c]*alpha+[17,22,29][c]*paper
      sums[3]+=alpha+paper
    }
    const off=4*(y*size+x)
    for(let c=0;c<3;c++) dst.data[off+c]=Math.round(sums[c]/(sums[3]||1))
    dst.data[off+3]=Math.round(sums[3]/(n*n)*255)
  }
  await writeFile(tile?'assets/icon-'+size+'.png':'assets/mark.png',PNG.sync.write(dst))
}
