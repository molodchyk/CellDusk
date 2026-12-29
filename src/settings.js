export const MODES = ['dark', 'ribbon', 'original']
export const THEMES = ['graphite', 'navy', 'pine', 'black']
export const DEFAULTS = Object.freeze({mode:'dark', theme:'graphite', follow:false, last:'dark', rev:0})
export const KEY = 'view.v1'

export function normalize(raw) {
  const valid = (list,key) => list.includes(raw?.[key]) ? raw[key] : DEFAULTS[key]
  const mode = valid(MODES, 'mode')
  return {
    mode,
    theme:valid(THEMES, 'theme'),
    follow:mode !== 'original' && raw?.follow === true,
    last:mode === 'original' ? valid(['dark', 'ribbon'], 'last') : mode,
    rev:Number.isSafeInteger(raw?.rev) && raw.rev >= 0 ? raw.rev : 0
  }
}

export function shown(prefs, systemDark, forced = false, comparing = false) {
  if (forced || comparing || (prefs.follow && !systemDark)) return 'original'
  return prefs.mode
}

// Operations keep independent changes from two windows intact. Only the worker
// writes, and every operation starts from the most recent verified value.
export function change(prev, op) {
  const s = normalize(prev)
  const setMode = mode => {
    s.mode = mode
    if (mode !== 'original') s.last = mode
    s.follow = false
  }
  switch (op?.key) {
    case 'reset': return {...DEFAULTS, rev:s.rev + 1}
    case 'mode':
      if (!MODES.includes(op.value)) throw new TypeError('Unknown mode')
      setMode(op.value)
      break
    case 'theme':
      if (!THEMES.includes(op.value)) throw new TypeError('Unknown theme')
      s.theme = op.value
      if (s.mode === 'original') setMode(s.last)
      break
    case 'follow':
      if (typeof op.value !== 'boolean') throw new TypeError('Invalid setting')
      s.follow = op.value
      if (s.follow && s.mode === 'original') s.mode = s.last
      break
    case 'toggle':
      setMode(s.mode === 'original' ? s.last : 'original')
      break
    case 'cycle':
      setMode(MODES[(MODES.indexOf(s.mode) + 1) % MODES.length])
      break
    default: throw new TypeError('Unknown action')
  }
  return {...s, rev:s.rev + 1}
}

export async function read(area) {
  return normalize((await area.get(KEY))[KEY])
}

export function writer(area, pause = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  let queue = Promise.resolve()
  async function commit(op) {
    let desired
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const previous = await read(area)
        if (!desired) desired = change(previous, op)
        // The previous attempt can have succeeded just before a read failed.
        if (previous.rev >= desired.rev) {
          if (same(previous, desired)) return previous
          throw new RangeError('Concurrent change')
        }
        await area.set({[KEY]: desired})
        const actual = (await area.get(KEY))[KEY]
        if (same(actual, desired)) return desired
        throw new Error('Write could not be verified')
      } catch (error) {
        if (error instanceof TypeError || error instanceof RangeError || attempt === 2) throw error
        await pause(attempt === 0 ? 75 : 250)
      }
    }
  }
  return op => {
    const next = queue.then(() => commit(op))
    queue = next.then(() => {}, () => {})
    return next
  }
}

export function same(actual, expected) {
  return Object.keys(DEFAULTS).every(key => actual?.[key] === expected[key])
}
