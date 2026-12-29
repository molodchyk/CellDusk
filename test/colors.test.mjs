import test from 'node:test'
import assert from 'node:assert/strict'
import {matrix, PALETTES} from '../src/colors.js'
import {THEMES} from '../src/settings.js'

const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
function apply(m,pixel) {
  return [0,1,2,3].map(i=>{
    const row=m.slice(i*5,i*5+5)
    const result=row.reduce((sum,n,j)=>sum+n*(j===4?255:pixel[j]),0)
    return Math.max(0,Math.min(255,Math.round(result)))
  })
}
function lum(hex) {
  const values=rgb(hex).map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return values.reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0)
}
test('every theme maps white paper and black text to its documented colors',()=>{
  assert.deepEqual(Object.keys(PALETTES),THEMES)
  for(const name of THEMES) {
    const m=matrix(name),{paper,ink}=PALETTES[name]
    assert.equal(m.length,20)
    assert(m.every(Number.isFinite))
    assert.deepEqual(apply(m,[255,255,255,255]),[...rgb(paper),255])
    assert.deepEqual(apply(m,[0,0,0,255]),[...rgb(ink),255])
    assert((lum(ink)+.05)/(lum(paper)+.05)>12)
    let last=256
    for(let i=0;i<256;i++) {
      const [r,g,b,a]=apply(m,[i,i,i,i])
      assert.equal(a,i)
      const avg=(r+g+b)/3
      assert(avg<=last)
      last=avg
    }
  }
})
test('red, green and blue marks retain their dominant channel',()=>{
  for(const name of THEMES) for(const [hex,channel] of [['#ff0000',0],['#ffb6bb',0],['#00aa11',1],['#c6efce',1],['#538cd6',2]]) {
    const color=apply(matrix(name),[...rgb(hex),255]).slice(0,3)
    assert.equal(color.indexOf(Math.max(...color)),channel,name+' '+hex)
  }
})
