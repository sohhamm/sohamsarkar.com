type Shape = readonly [mark: string, coverage: string]

const COLUMNS = 52
const ROWS = 27
const ROW_HEIGHT = 14
const CHARACTER_WIDTH = 6.62
const UNITS_PER_COLUMN = 0.215
const UNITS_PER_ROW = (UNITS_PER_COLUMN * ROW_HEIGHT) / CHARACTER_WIDTH
const ROLL = 0.28
const DEFAULT_ANGLE = 8

const CAMERA_DISTANCE = 26
const HORIZON = 1
const PHOTON_SPHERE = 1.5
const DISK_START = 2.6
const DISK_END = 9

const FILL = '.-x10108#@'
const SHAPES: readonly Shape[] = [
  ['.', '001122'],
  [',', '001143'],
  ["'", '221100'],
  ['`', '311100'],
  ['"', '443300'],
  ['-', '005622'],
  ['_', '000044'],
  ['=', '007722'],
  ['/', '134541'],
  ['\\', '315414'],
  ['+', '117722'],
  ['x', '119955'],
  ['7', '455842'],
  ['L', '419254'],
  ['J', '353945'],
  ['Y', '449933'],
  ['1', '436756'],
]
const INKS = ['#63301a', '#a04a1f', '#d86c2e', '#ff974d', '#ffc98c', '#fff3dd']

function lightAlongRay(x: number, y: number, tilt: number): number {
  const sin = Math.sin(tilt)
  const cos = Math.cos(tilt)
  let px = x
  let py = y * cos + CAMERA_DISTANCE * sin
  let pz = CAMERA_DISTANCE * cos - y * sin
  let vx = 0
  let vy = -sin
  let vz = -cos
  const momentum = (py * vz - pz * vy) ** 2 + (pz * vx - px * vz) ** 2 + (px * vy - py * vx) ** 2
  let light = 0
  let closest = CAMERA_DISTANCE

  for (let step = 0; step < 400; step++) {
    const r = Math.hypot(px, py, pz)
    closest = Math.min(closest, r)
    if (r < HORIZON) return light
    if (r > CAMERA_DISTANCE + 4) break
    const time = Math.max(0.04, Math.min(1.2, (r - 0.9) * 0.16))
    const bend = ((-1.5 * momentum) / r ** 5) * time
    vx += px * bend
    vy += py * bend
    vz += pz * bend
    const nextX = px + vx * time
    const nextY = py + vy * time
    const nextZ = pz + vz * time
    if (py * nextY < 0) {
      const crossing = py / (py - nextY)
      const diskX = px + (nextX - px) * crossing
      const diskZ = pz + (nextZ - pz) * crossing
      light += diskLight(diskX, diskZ, vx, vy, vz)
    }
    px = nextX
    py = nextY
    pz = nextZ
  }
  return light + 1.3 * Math.exp((PHOTON_SPHERE - closest) / 0.16)
}

function diskLight(x: number, z: number, vx: number, vy: number, vz: number): number {
  const r = Math.hypot(x, z)
  if (r < DISK_START || r > DISK_END) return 0
  const speed = Math.hypot(vx, vy, vz)
  const orbitSpeed = Math.sqrt(0.5 / r)
  const towardsCamera = (orbitSpeed * (x * vz - z * vx)) / (r * speed)
  const depth = 1 / Math.max(0.3, Math.abs(vy / speed))
  const shift = Math.sqrt(1 - 1.5 / r) / (1 + towardsCamera)
  const rings = 0.72 + 0.28 * Math.sin(r * 5.2 + Math.sin(r * 2.1) * 2)
  const edge = Math.min(1, (r - DISK_START) / 0.35) * Math.min(1, (DISK_END - r) / 4)
  return 0.8 * (3 / r) ** 2 * shift * rings * edge * depth
}

function grain(column: number, row: number): number {
  const wave = Math.sin(column * 127.1 + row * 311.7) * 43758.5453
  return wave - Math.floor(wave)
}

function markFor(light: readonly number[], column: number, row: number): string {
  const mean = light.reduce((sum, value) => sum + value, 0) / light.length
  if (mean < 0.035) return ' '
  if (Math.min(...light) > mean * 0.62 && mean > 0.16) {
    const level = mean * FILL.length + (grain(column, row) - 0.5) * 2.4
    return FILL.charAt(Math.max(0, Math.min(FILL.length - 1, Math.floor(level))))
  }
  let closest = ' '
  let smallest = Infinity
  for (const [mark, coverage] of SHAPES) {
    const distance = light.reduce(
      (sum, value, index) => sum + (Number(coverage.charAt(index)) / 9 - value) ** 2,
      0,
    )
    if (distance < smallest) {
      smallest = distance
      closest = mark
    }
  }
  return closest
}

function drawRow(row: number, tilt: number): {text: string; inks: string[]} {
  let text = ''
  const inks: string[] = []
  for (let column = 0; column < COLUMNS; column++) {
    const light: number[] = []
    for (let part = 0; part < 6; part++) {
      const x = (column + ((part % 2) + 0.5) / 2 - COLUMNS / 2) * UNITS_PER_COLUMN
      const y = (ROWS / 2 - row - (Math.floor(part / 2) + 0.5) / 3) * UNITS_PER_ROW
      const ray = lightAlongRay(
        x * Math.cos(ROLL) + y * Math.sin(ROLL),
        y * Math.cos(ROLL) - x * Math.sin(ROLL),
        tilt,
      )
      light.push(1 - Math.exp(-ray * 2.6))
    }
    const heat = light.reduce((sum, value) => sum + value, 0) * 0.1 + Math.max(...light) * 0.4
    text += markFor(light, column, row)
    inks.push(INKS[Math.min(INKS.length - 1, Math.floor(heat ** 1.1 * INKS.length))])
  }
  return {text, inks}
}

function stripes(inks: readonly string[]): string {
  const starts = inks.flatMap((ink, column) => (ink === inks[column - 1] ? [] : [column]))
  const stops = starts.map(
    (from, index) => `${inks[from]} ${from}ch ${starts[index + 1] ?? inks.length}ch`,
  )
  return `linear-gradient(90deg,${stops.join(',')})`
}

function glow(angle: number): string[] {
  const disk = Math.max(0, 1 - Math.abs(angle) / 40)
  const shadow = (2.6 / UNITS_PER_COLUMN) * CHARACTER_WIDTH
  const amber = (strength: number) => `rgb(255 138 60/${strength.toFixed(3)})`
  return [
    `linear-gradient(164deg,#0000 41%,${amber(disk * 0.1)} 46%,${amber(disk * 0.34)} 50%,${amber(disk * 0.1)} 54%,#0000 59%)`,
    `radial-gradient(circle,#000 ${shadow - 8}px,${amber(0.42)} ${shadow + 3}px,${amber(0.18)} ${shadow + 32}px,${amber(0.05)} ${shadow + 80}px,#0000 ${shadow + 130}px)`,
    'linear-gradient(#050303,#050303)',
  ]
}

function blackHole(angle: number, title = '', caption = ''): string[] {
  const tilt = (angle * Math.PI) / 180
  const backdrop = glow(angle)
  const rows = Array.from({length: ROWS}, (_, row) => drawRow(row, tilt))
  const styles = rows.map(({inks}, row) => {
    const slice = `0 ${-row * ROW_HEIGHT}px/${COLUMNS}ch ${ROWS * ROW_HEIGHT}px`
    const corners = row === 0 ? '12px 12px 0 0' : row === ROWS - 1 ? '0 0 12px 12px' : '0'
    return [
      'display:inline-block',
      `font:bold 11px/${ROW_HEIGHT}px Menlo,Consolas,"DejaVu Sans Mono",monospace`,
      'color:transparent',
      `background:${[stripes(inks), ...backdrop.map(layer => `${layer} ${slice}`)].join(',')}`,
      `background-clip:text${',border-box'.repeat(backdrop.length)}`,
      `border-radius:${corners}`,
    ].join(';')
  })
  return [
    `\n${rows.map(({text}) => `%c${text}\n`).join('')}%c${title}\n%c${caption}`,
    ...styles,
    'font:600 15px/22px system-ui,sans-serif;padding-top:12px',
    'font:13px/20px system-ui,sans-serif',
  ]
}

export function printBlackHole() {
  Object.assign(window, {
    blackhole(angle: unknown = DEFAULT_ANGLE) {
      const degrees = Number(angle)
      const safe = Number.isFinite(degrees) ? Math.max(-90, Math.min(90, degrees)) : DEFAULT_ANGLE
      console.log(...blackHole(safe))
    },
  })
  console.log(
    ...blackHole(
      DEFAULT_ANGLE,
      'Soham Sarkar',
      'This black hole was ray traced into text when the page loaded.\nType blackhole(90) to look straight down on it. Any angle works.',
    ),
  )
}
