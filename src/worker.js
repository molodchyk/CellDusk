import {writer} from './settings.js'

const save = writer(chrome.storage.local)
const popup = chrome.runtime.getURL('popup.html')

function registerFeedback() {
  const fields = new URLSearchParams({
    product:'celldusk', source:'chrome', version:chrome.runtime.getManifest().version,
    lang:chrome.i18n.getUILanguage()
  })
  // Chrome opens this page only after removal. No workbook or usage information.
  chrome.runtime.setUninstallURL('https://molodchyk.com/extensions/uninstall/#' + fields)
    .catch(() => console.warn('CellDusk could not register the removal page.'))
}
chrome.runtime.onInstalled.addListener(registerFeedback)
chrome.runtime.onStartup.addListener(registerFeedback)

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.url !== popup || message?.type !== 'change') return
  const op = message.operation
  if (!['mode','theme','follow','reset'].includes(op?.key)) return
  save(op).then(view => respond({ok:true, view}), () => respond({ok:false}))
  return true
})

chrome.commands.onCommand.addListener(command => {
  const key = {'toggle-mode':'toggle', 'cycle-mode':'cycle'}[command]
  if (key) save({key}).catch(() => console.warn('CellDusk could not save the selected mode.'))
})
