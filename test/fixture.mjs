/** A small, local spreadsheet-shaped DOM and canvas. All network requests intercepted. */
import assert from 'node:assert/strict'
import {mode} from './kit.mjs'
export const host='https://de5-excel.officeapps.live.com'
export const view=host+'/x/_layouts/xlviewerinternal.aspx'
export const embed=host+'/x/_layouts/xlembed.aspx'
export const parent='https://example.test/workbook'
export const grid={x:36,y:168,width:748,height:365}
export const toolbar={x:0,y:50,width:810,height:65}
export const sheetHTML='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
  '<title>Local display fixture</title><style>'+
  '*{box-sizing:border-box}body{margin:0;color:black;background:white;font:16px Arial;overflow:hidden}'+
  '#Header,#Ribbon,#AdditionalBars,#Footer{display:flex;align-items:center;padding-left:28px}'+
  '#Header{height:50px;background:#107c41;color:white}#Ribbon{height:65px;background:#fff}'+
  '#AdditionalBars{height:38px;background:#f5f5f5}#Footer{position:fixed;bottom:0;height:32px;width:100%;background:#fafafa}'+
  'button,input{font:inherit;margin-left:20px}#cell{width:380px;color:black;background:white;border:1px solid #ccc;padding:4px}'+
  'canvas{position:absolute;left:36px;top:168px;background:white}'+
  '</style></head><body><div id="Header">Planning.xlsx</div>'+
  '<div id="Ribbon">Home<button id="edit">Edit</button><button id="copy">Copy</button></div>'+
  '<div id="AdditionalBars">B2<input id="cell" aria-label="B2" value="12"></div>'+
  '<div id="renderer"></div><div id="Footer">Sheet 1</div></body></html>'
export async function insertGrid(frame) {
  await frame.evaluate(()=>{
    document.querySelector('#renderer').innerHTML='<div class="ewr-sheetcontainer"><canvas width="748" height="365" class="ewr-sheettable"></canvas></div>'
    const ctx=document.querySelector('canvas').getContext('2d')
    const cell=document.getElementById('cell')
    function draw() {
      ctx.fillStyle='#fff'
      ctx.fillRect(0,0,748,365)
      ctx.fillStyle='#f0f3f5'
      ctx.fillRect(0,0,748,40)
      ctx.fillStyle='#c6efce'
      ctx.fillRect(398,80,200,40)
      ctx.fillStyle='#ffb6bb'
      ctx.fillRect(398,120,200,40)
      ctx.fillStyle='#ffe699'
      ctx.fillRect(398,160,200,40)
      ctx.fillStyle='#0070c0'
      ctx.fillRect(398,200,200,40)
      ctx.fillStyle='#111'
      ctx.font='18px Arial'
      for(const [x,y,text] of [[85,26,'A'],[286,26,'B'],[493,26,'C'],[12,66,'Project'],
        [212,66,'Hours'],[420,66,'Status'],[12,105,'Design'],[212,105,cell.value],
        [420,105,'On track'],[12,145,'Review'],[212,145,'8'],[420,145,'Due']])ctx.fillText(text,x,y)
      ctx.strokeStyle='#c4ccd0'
      for(const x of [0,198,398,598,747])ctx.strokeRect(x+.5,.5,0,364)
      for(let y=0;y<365;y+=40)ctx.strokeRect(.5,y+.5,747,0)
      ctx.strokeStyle='#107c41';ctx.lineWidth=2;ctx.strokeRect(198,80,200,40)
    }
    cell.oninput=draw
    document.getElementById('edit').onclick=()=>cell.focus()
    document.getElementById('copy').onclick=()=>{cell.select();window.fixtureSelection=cell.value.slice(cell.selectionStart,cell.selectionEnd)}
    draw()
  })
}
export async function intercept(context) {
  const unexpected=[]
  await context.route(/^https?:\/\//,async r=>{
    const url=r.request().url()
    if(r.request().resourceType()==='document') {
      const body=url===parent?('<!doctype html><style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><iframe src="'+embed+'"></iframe>'):sheetHTML
      await r.fulfill({contentType:'text/html',body})
    } else {
      unexpected.push(r.request().resourceType())
      await r.abort()
    }
  })
  return unexpected
}
export async function sheet(context,url=view,expected='dark') {
  const page=await context.newPage()
  await page.goto(url)
  const frame=url===parent?page.frames().find(f=>f.url()===embed):page.mainFrame()
  assert(frame)
  await insertGrid(frame)
  if(expected)await mode(frame,expected)
  return {page,frame}
}
