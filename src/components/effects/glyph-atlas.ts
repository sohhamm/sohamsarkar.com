// One upload for every character, the soft dust mote and the diffraction star.
export function glyphAtlas() {
  const atlas = document.createElement('canvas')
  atlas.width = 16 * 64
  atlas.height = 64
  const ctx = atlas.getContext('2d')!
  ctx.scale(64 / 48, 64 / 48)
  const glow = ctx.createRadialGradient(24, 24, 0, 24, 24, 24)
  glow.addColorStop(0, 'white')
  glow.addColorStop(0.35, '#ffffff99')
  glow.addColorStop(1, '#ffffff00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 48, 48)
  ctx.fillStyle = 'white'
  ctx.beginPath()
  ctx.moveTo(72, 0)
  for (const [x, y] of [
    [75, 21],
    [96, 24],
    [75, 27],
    [72, 48],
    [69, 27],
    [48, 24],
    [69, 21],
  ])
    ctx.lineTo(x, y)
  ctx.fill()
  ctx.font = 'bold 37px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  Array.from('.:+-=*/x018%#@').forEach((glyph, i) => ctx.fillText(glyph, (i + 2.5) * 48, 25))
  return atlas
}
