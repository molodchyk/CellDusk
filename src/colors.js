// Operate only on the browser's rendered image. No reading canvas pixels,
// workbook data, fonts, filenames or cell styles. The three output channels
// share a lightness correction. Unlike a negative, a red mark stays red.
export const PALETTES = Object.freeze({
  graphite:{paper:'#11161d', ink:'#f1f5fb'},
  navy:    {paper:'#0d2034', ink:'#e1f3ff'},
  pine:    {paper:'#09291f', ink:'#e1ffef'},
  black:   {paper:'#030405', ink:'#f8f9fa'}
})
const channels = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16) / 255)
export function matrix(palette) {
  const {paper, ink} = PALETTES[palette]
  const low = channels(paper), high = channels(ink)
  // Mix perceptual lightness with a neutral average to retain vivid fills.
  const w = [0.29, 0.48, 0.23]
  const saturation = 1.03
  return [0,1,2].flatMap(i => [
    ...w.map((weight,j) => (i === j ? saturation : 0) +
      (low[i] - high[i] - saturation) * weight),
    0, high[i]
  ]).concat([0,0,0,1,0])
}
