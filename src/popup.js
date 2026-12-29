import {createElement, CircleHelp, X, Moon, PanelsTopLeft, Sun, Eye, Check, RotateCcw} from 'lucide'
import {DEFAULTS, KEY, change, normalize, read, shown} from './settings.js'
const $ = id => document.getElementById(id)
const text = key => chrome.i18n.getMessage(key)
const dark = matchMedia('(prefers-color-scheme: dark)')
const highContrast = matchMedia('(forced-colors: active)')
let state = DEFAULTS, loading = true, failed, ready = false, inTab = false
let holding = false, keepAlive, port
const pending = []
let processing = false

function strings() {
  document.documentElement.lang = chrome.i18n.getUILanguage().replaceAll('_','-')
  document.title = text('name')
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = text(node.dataset.copy)
  for (const node of document.querySelectorAll('[data-label]')) {
    node.setAttribute('aria-label', text(node.dataset.label))
    if (node.type === 'radio') node.parentElement.title = text(node.dataset.label)
  }
  const icons = {help:CircleHelp,moon:Moon,ribbon:PanelsTopLeft,sun:Sun,eye:Eye,check:Check,reset:RotateCcw}
  for (const node of document.querySelectorAll('[data-icon]')) {
    const key = node.dataset.icon
    const svg = createElement(icons[key])
    svg.classList.add(key)
    svg.setAttribute('aria-hidden','true')
    node.replaceWith(svg)
  }
}

function render() {
  const view = pending.reduce((s,item) => change(s,item.operation), state)
  for (const input of document.querySelectorAll('input[type="radio"]')) input.checked = view[input.name] === input.value
  $('follow').checked = view.follow
  $('preview').dataset.theme = view.theme
  $('preview').dataset.view = shown(view, dark.matches, highContrast.matches, holding)
  $('currentTheme').textContent = text(view.theme)
  $('peek').classList.toggle('holding',holding)
  const disabled = loading || !!failed
  for (const id of ['modes','swatches','follow','reset']) $(id).disabled = disabled
  $('peek').disabled = disabled || shown(view,dark.matches,highContrast.matches) === 'original'
  const context = highContrast.matches ? 'forced' :
    (view.follow && !dark.matches ? 'followingLight' : (inTab && !ready ? 'openExcel' : ''))
  $('context').hidden = !context
  $('context').textContent = context ? text(context) : ''
  const message = failed ? (loading ? 'loadFailed' : 'saveFailed') : loading ? 'loading' : pending.length ? 'saving' : 'saved'
  $('save').textContent = text(message)
  $('save').parentElement.dataset.saved = failed ? 'false' : message === 'saved' ? 'true' : ''
  $('retry').hidden = !failed
  $('reset').hidden = !!failed
}

function receive(view) {
  if (view.rev >= state.rev) state = view
}
async function initialize() {
  loading = true
  failed = false
  render()
  try {
    receive(await read(chrome.storage.local))
    loading = false
  } catch { failed = true }
  render()
}
// Send each edit while the action is open. The worker serializes its writes
// even if Chrome destroys the popup immediately after a second click.
async function dispatch(operation) {
  try { return await chrome.runtime.sendMessage({type:'change',operation}) }
  catch { return null }
}
async function flush() {
  if (processing) return
  processing = true
  try {
    while (pending.length) {
      const answer = await pending[0].receipt
      if (!answer?.ok || !answer.view) throw new Error('Unconfirmed')
      receive(normalize(answer.view))
      pending.shift()
    }
  } catch { failed = true }
  finally { processing = false; render() }
}
function edit(operation) {
  if (failed || loading) return
  endHold()
  pending.push({operation,receipt:dispatch(operation)})
  render()
  void flush()
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !Object.hasOwn(changes,KEY)) return
  const value = changes[KEY].newValue
  if (value) receive(normalize(value))
  else state = DEFAULTS
  render()
})
for (const input of document.querySelectorAll('input[type=radio]')) {
  input.addEventListener('change', () => edit({key:input.name, value:input.value}))
  input.addEventListener('click', () => {
    if (input.name === 'mode' && state.follow && !dark.matches && state.mode === input.value && !pending.length)
      edit({key:'mode', value:input.value})
  })
}
$('follow').addEventListener('change', e => edit({key:'follow',value:e.target.checked}))
$('reset').addEventListener('click', () => edit({key:'reset'}))
$('retry').addEventListener('click', () => {
  if (loading) void initialize()
  else {
    failed=false
    // Replay unconfirmed absolute choices in their original order.
    for (const item of pending) item.receipt=dispatch(item.operation)
    render()
    void flush()
  }
})
for (const media of [dark, highContrast]) media.addEventListener('change', () => {endHold(); render()})

async function listen() {
  // The tabs permission isn't needed to address the current tab by ID.
  // Never read its URL, title or contents.
  try {
    const [active] = await chrome.tabs.query({currentWindow:true,active:true})
    if (active?.id == null) return
    const channel = chrome.tabs.connect(active.id,{name:'celldusk:preview'})
    channel.onMessage.addListener(msg => {
      if (msg?.type !== 'display') return
      inTab = true
      if (msg.ready) ready = true
      if (holding) channel.postMessage({hold:true})
      render()
    })
    channel.onDisconnect.addListener(() => {
      void chrome.runtime.lastError
      if (port !== channel) return
      port = null; ready=false; inTab=true
      endHold(); render()
    })
    port = channel
  } catch {inTab=true;render()}
}
function tell(hold) {
  try { port?.postMessage({hold}) } catch { port=null; ready=false }
}
function beginHold() {
  if (holding || $('peek').disabled) return
  holding=true; tell(true)
  keepAlive=setInterval(() => tell(true),1000)
  render()
}
function endHold() {
  if (!holding) return
  holding=false; clearInterval(keepAlive); tell(false)
  render()
}
const peek = $('peek')
peek.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !e.isPrimary) return
  peek.setPointerCapture(e.pointerId)
  beginHold()
})
for (const type of ['pointerup','pointercancel','lostpointercapture','blur']) peek.addEventListener(type,endHold)
peek.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.key === 'Enter') {e.preventDefault();beginHold()}
})
peek.addEventListener('keyup', e => {
  if (e.code === 'Space' || e.key === 'Enter') {e.preventDefault();endHold()}
})
// Screen readers can synthesize a click without any pointer or key event.
peek.addEventListener('click', e => {
  if (e.detail === 0 && !holding) {
    beginHold()
    setTimeout(endHold,1800)
  }
})
for (const type of ['blur','pagehide']) window.addEventListener(type,endHold)
document.addEventListener('visibilitychange', () => { if (document.hidden) endHold() })

function toggleHelp() {
  endHold()
  const show = $('helpPanel').hidden
  $('helpPanel').hidden = !show
  $('controls').hidden = show
  $('help').setAttribute('aria-expanded',String(show))
  $('help').setAttribute('aria-label',text(show?'back':'help'))
  const icon = createElement(show ? X : CircleHelp)
  icon.setAttribute('aria-hidden','true')
  $('help').replaceChildren(icon)
}
$('help').addEventListener('click',toggleHelp)
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  if (!$('helpPanel').hidden) {e.preventDefault();toggleHelp();$('help').focus()}
  endHold()
})
strings()
void initialize()
void listen()
