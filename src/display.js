import {matrix} from './colors.js'
import {normalize, shown, KEY, read} from './settings.js'

const host = location.hostname
// Stay out of the Office viewer shell, non-Excel editors and the sign-in flow.
// The live host can be regional (e.g. de5-excel.officeapps.live.com).
function excelHost() {
  return host === 'officeapps.live.com' ||
    /(?:^|[.-])excel\.officeapps\.live\.com$/.test(host)
}
if (excelHost() && document.contentType === 'text/html') start()

function start() {
  const system = matchMedia('(prefers-color-scheme: dark)')
  const contrast = matchMedia('(forced-colors: active)')
  const selector = 'canvas.ewr-sheettable, .ewr-sheetcontainer, .ewa-clientarea, [id$="_ewaCtl_gridDiv"]'
  const attr = 'data-celldusk-mode'
  const id = 'celldusk-v1-tones'
  const ns = 'http://www.w3.org/2000/svg'
  let prefs, svg, filterColor, color, ready = false
  let active = true
  const comparing = new Set()
  const ports = new Set()
  function element(tag, attributes) {
    const node = document.createElementNS(ns, tag)
    for (const [k,v] of Object.entries(attributes)) node.setAttribute(k,v)
    return node
  }
  function ensureFilter() {
    if (!svg?.isConnected) {
      // An update can orphan an invalidated content script until page refresh.
      document.querySelector('svg[data-celldusk-defs="v1"]')?.remove()
      svg = element('svg', {'data-celldusk-defs':'v1', width:'0',height:'0','aria-hidden':'true',focusable:'false'})
      const defs = element('defs', {})
      const filter = element('filter', {id,'color-interpolation-filters':'sRGB', x:'0',y:'0',width:'100%',height:'100%'})
      filterColor = element('feColorMatrix', {type:'matrix'})
      filter.append(filterColor)
      defs.append(filter)
      svg.append(defs)
      document.body.append(svg)
      color = null
    }
    if (color !== prefs.theme) {
      filterColor.setAttribute('values', matrix(prefs.theme).map(n=>n.toFixed(7)).join(' '))
      color = prefs.theme
    }
  }
  function update() {
    if (!document.documentElement || !ready || !prefs) return
    const mode = shown(prefs, system.matches, contrast.matches, comparing.size > 0)
    if (mode === 'original' || !active) document.documentElement.removeAttribute(attr)
    else {
      ensureFilter()
      document.documentElement.setAttribute(attr,mode)
    }
  }
  function notify(port) {
    try { port.postMessage({type:'display', ready, forced:contrast.matches}) } catch { ports.delete(port) }
  }
  function detect() {
    if (!document.body || !document.querySelector(selector)) return false
    ready = true
    update()
    ports.forEach(notify)
    return true
  }
  // Watch only while the Office renderer is starting. Sheet changes use CSS.
  const observer = new MutationObserver(() => { if (detect()) observer.disconnect() })
  function findGrid() {
    if (!ready && !detect()) observer.observe(document.documentElement, {subtree:true,childList:true})
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', findGrid, {once:true})
  else findGrid()
  function reload() {
    const version = prefs?.rev
    read(chrome.storage.local).then(latest => {
      if (prefs?.rev === version) { prefs = latest; update() }
    }).catch(() => {
      if (!prefs) console.warn('CellDusk could not load the saved appearance.')
    })
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !Object.hasOwn(changes,KEY)) return
    prefs = normalize(changes[KEY].newValue)
    update()
  })
  system.addEventListener('change', update)
  contrast.addEventListener('change', () => {update();ports.forEach(notify)})
  chrome.runtime.onConnect.addListener(port => {
    if (port.name !== 'celldusk:preview' || port.sender?.id !== chrome.runtime.id ||
        port.sender?.url !== chrome.runtime.getURL('popup.html')) return
    ports.add(port)
    let expiry
    function release() {
      clearTimeout(expiry)
      if (comparing.delete(port)) update()
    }
    port.onMessage.addListener(msg => {
      if (msg?.hold !== true) {release();return}
      if (!ready) return
      clearTimeout(expiry)
      comparing.add(port)
      update()
      expiry = setTimeout(release, 3000)
    })
    port.onDisconnect.addListener(() => {ports.delete(port);release()})
    notify(port)
  })
  addEventListener('pagehide', () => {active=false;comparing.clear();observer.disconnect();update()})
  addEventListener('pageshow', event => {
    if (event.persisted) { active=true;findGrid();reload() }
  })
  reload()
}
