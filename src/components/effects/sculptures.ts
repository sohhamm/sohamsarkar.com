// Each drawing is a set of filaments sampled in 3D. The visible frame is
// ±1 vertically, with positive Z towards the viewer. One point holds
// xyz, light, diameter, colour temperature and sprite index.
const {sin, cos, PI, exp, abs, sqrt} = Math
const TAU = 2 * PI
export type Sculpture =
  | 'bloom'
  | 'layers'
  | 'helix'
  | 'split'
  | 'pulse'
  | 'iris'
  | 'flight'
  | 'print'
  | 'badger'
  | 'hourglass'
  | 'exchange'
  | 'house'
  | 'purse'

// Reuse CPU storage across cards. The WebGL upload copies the view before
// the next drawing starts, so none of the intermediate arrays need caching.
let points = new Float32Array(65536 * 7)
export function sculpture(name: Sculpture) {
  let seed = 317
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const noise = () => random() - 0.5
  let cursor = 0
  function dot(x: number, y: number, z: number, light: number, size = 0.014, hot = 0, sprite = 0) {
    if (cursor === points.length) {
      const larger = new Float32Array(points.length * 2)
      larger.set(points)
      points = larger
    }
    points[cursor++] = x
    points[cursor++] = y
    points[cursor++] = z
    points[cursor++] = light
    points[cursor++] = size
    points[cursor++] = hot
    points[cursor++] = sprite
  }
  // A few ionized specks, larger halos and stray characters break up the
  // otherwise regular sampling. The seed keeps the still and live poses aligned.
  function ink(x: number, y: number, z: number, light: number, hot = 0) {
    const a = light * (0.6 + random() * 0.8)
    dot(x, y, z, a, 0.014, hot)
    const spark = random()
    if (spark < 0.003) {
      dot(x, y, z, 0.65 + a, 0.036, 0.6)
      dot(x, y, z, 0.27 + a, 0.118, 0.1)
      if (spark < 0.00016) dot(x, y, z, 1.2, 0.115, 0.92, 1)
    } else if (spark < 0.075) {
      dot(x, y, z, a * 0.095, 0.068)
    } else if (spark < 0.119) {
      const distance = 0.1 + random() ** 3 * 0.83
      const type = random() < 0.092
      dot(
        x + noise() * distance,
        y + noise() * distance,
        z + noise() * 0.6,
        0.14 + random() * (type ? 0.67 : 1.15),
        type ? 0.087 : 0.009 + random() * 0.013,
        0,
        type ? 2 + Math.floor(random() * 13) : 0,
      )
    }
  }

  const drawings = {
    // Layers of cupped petals. Each vein runs from the receptacle to the tip.
    bloom() {
      for (let row = 0; row < 3; row++) {
        const count = [8, 7, 5][row]
        for (let k = 0; k < count; k++) {
          const angle = (k * TAU) / count + [0.18, 0.52, 0.06][row]
          for (let j = -9; j <= 9; j++) {
            const v = j / 9
            for (let i = 0; i <= 150; i++) {
              const t = i / 150
              const r = (0.04 + [1.16, 0.85, 0.48][row] * t ** 1.12) * (1 - 0.065 * v * v)
              const w = sin(t * PI) ** 0.75 * v * (0.4 - row * 0.055)
              const x = cos(angle) * r - sin(angle) * w
              const z = sin(angle) * r + cos(angle) * w
              const y =
                -0.49 +
                (0.63 + row * 0.31) * t -
                (0.29 - row * 0.09) * sin(t * PI) +
                0.15 * v * v * sin(t * PI)
              const rim = abs(v) === 1 || j === 0
              ink(
                x,
                y * 0.97 - z * 0.26 - 0.096,
                z,
                (rim ? 0.88 : 0.29) * (0.1 + t ** 1.3) + 0.06,
                rim ? t * 0.55 : 0,
              )
            }
          }
        }
      }
      for (let i = 0; i < 680; i++) {
        const t = random() * TAU,
          r = random() ** 0.6 * 0.23
        dot(
          cos(t) * r,
          0.034 + noise() * 0.17 + sin(t) * r * 0.4,
          sin(t) * r,
          0.3 + random(),
          0.015 + random() * 0.014,
          random(),
        )
      }
    },

    // Exploded isometric circuit boards, with etched traces fanning out
    // from the die and vias connecting adjacent layers.
    layers() {
      for (let layer = -1; layer <= 1; layer++) {
        const plot = (x: number, y: number, h: number, light: number, hot = 0) => {
          const z = (x + y) * 0.73
          ink((x - y) * 0.83, layer * 0.365 - z * 0.405 + h + 0.032, z, light, hot)
        }
        for (const side of [-1, 1]) {
          for (let j = 0; j < 7; j++) {
            const w = j === 6 ? 0.635 : 0.72
            for (let i = 0; i < 240; i++) {
              const x = (i / 120 - 1) * w
              const h = j === 6 ? 0 : -0.009 * j
              const a = j === 0 ? 0.88 : j === 5 ? 0.56 : 0.14
              plot(x, side * w, h, a, j === 0 ? 0.45 : 0)
              plot(side * w, x, h, a, j === 0 ? 0.45 : 0)
            }
          }
          for (let j = -13; j <= 13; j++) {
            const y = j * 0.044
            const turn = 0.25 + random() * 0.2
            const brightness = 0.1 + random() ** 2 * 0.38
            for (let i = 0; i <= 90; i++) {
              const x = 0.12 + i * 0.006
              const bend = y * 0.64 + 0.36 * y * Math.min(1, Math.max(0, (x - turn) * 7))
              plot(side * x, bend, 0, brightness)
              plot(bend, side * x, 0, brightness)
            }
            if (layer !== 1 && j % 4 === 0) {
              for (let i = 0; i < 42; i++) plot(y, side * 0.65, i * 0.008, 0.28, 0.32)
            }
          }
        }
        for (let i = 0; i < 1200; i++)
          plot(noise() * 0.34, noise() * 0.34, random() * 0.04, 0.55, 0.6)
      }
    },

    helix() {
      const base = (x: number, y: number, z: number, light: number, hot = 0) => {
        ink(x * 0.966 - y * 0.26, x * 0.172 + y * 0.966, z, light * (1 - (x / 1.49) ** 6), hot)
      }
      for (let i = 0; i <= 460; i++) {
        const x = (i / 230 - 1) * 1.49
        const theta = 4.1 * x + 0.52
        for (let j = 0; j < 50; j++) {
          const phase = (j / 25) * TAU
          const angle = theta + (j >= 25 ? PI : 0)
          const r = 0.416 + 0.092 * sin(phase)
          base(
            x,
            r * cos(angle) + 0.106 * cos(phase) * sin(angle),
            r * sin(angle) - 0.106 * cos(phase) * cos(angle),
            0.38 + 0.17 * sin(phase * 3),
            0.18 * cos(phase),
          )
        }
        if (i % 15 === 0) {
          for (let j = -60; j <= 60; j++) {
            const r = j * 0.0066
            base(x, r * cos(theta), r * sin(theta), 0.68, 0.34)
            if (abs(j) > 46)
              base(x + noise() * 0.05, r * cos(theta) + noise() * 0.05, r * sin(theta), 1, 0.45)
          }
        }
      }
    },

    split() {
      // Cut through a sphere, keep the four sections on a common axis.
      for (let slab = 0; slab < 4; slab++) {
        for (let j = 0; j <= 17; j++) {
          const h = slab * 0.5 + j / 34 - 1
          const r = sqrt(Math.max(0, 1 - h * h)) * 0.73
          const rim = j === 0 || j === 17
          const x = h * 0.72 + (slab - 1.5) * 0.236
          for (let i = 0; i < 344; i++) {
            const t = (i * TAU) / 344
            const y = r * sin(t)
            const z = r * cos(t)
            const a = x + z * 0.23
            ink(
              a * 0.934 - y * 0.36,
              a * 0.36 + y * 0.934,
              z,
              (rim ? 1.1 : 0.31) * (0.7 + 0.3 * cos(t - 0.8)),
              rim ? 0.44 : 0,
            )
          }
        }
      }
    },

    pulse() {
      for (let j = -32; j <= 32; j++) {
        const z = j / 32
        for (let i = -235; i <= 235; i++) {
          const x = i / 150
          const t = x - z * 0.33
          const wave =
            sin(t * 8 + 0.5) * exp(-t * t * 4.4) + 0.41 * cos(10 * t) * exp(-((t - 0.86) ** 2) * 10)
          const y = wave * (0.46 + 0.26 * cos(z * 2.6)) - z * 0.34 + 0.12 * sin(3 * x - z * 1.2)
          ink(x, y, z * 0.75, (j % 8 === 0 ? 0.95 : 0.39) * (1 - (x / 1.58) ** 4), abs(wave) * 0.38)
        }
      }
    },

    iris() {
      for (let i = 0; i < 350; i++) {
        const t = (i * TAU) / 350
        const bend = noise() * 0.09
        const light = 0.07 + 0.52 * random() ** 2
        for (let j = 0; j <= 64; j++) {
          const r = 0.232 + j * 0.0052 + noise() * 0.01
          const a = t + bend * sin(j / 13)
          ink(
            r * cos(a),
            r * sin(a),
            0.44 - r * r,
            light * (0.88 + 0.51 * cos(j * 0.27 + t * 11)),
            j < 10 ? 0.35 : 0.04,
          )
        }
      }
      for (let i = 0; i < 640; i++) {
        const t = (i * TAU) / 640
        for (const r of [0.225, 0.253, 0.564, 0.593, 0.68]) {
          if (r > 0.58 && sin(t * 6) < -0.1) continue
          ink(r * cos(t), r * sin(t), 0.44 - r * r, r < 0.24 ? 0.95 : 0.47, 0.27)
        }
        for (let j = 0; j < 16; j++) {
          const x = cos(t),
            y = sin(t)
          ink(
            x * (1.32 + 0.006 * j),
            y * abs(y) ** 0.6 * (0.626 + j * 0.012),
            -x * x * 0.47,
            0.52 / (1 + j * 0.45),
          )
        }
      }
      for (let i = 0; i < 100; i++)
        dot(-0.225 + noise() * 0.13, 0.278 + noise() * 0.045, 0.48, 1, 0.02, 0.89)
    },

    flight() {
      // Four folded triangular panels, all meeting at the nose.
      const folds = [
        [-1.24, 0.21, -0.4],
        [-0.63, -0.28, 0],
        [-0.51, -0.83, 0],
        [-0.22, -0.41, 0.18],
        [0.43, -0.77, 0.66],
      ]
      for (let side = 0; side < 4; side++) {
        const a = folds[side],
          b = folds[side + 1]
        for (let j = 0; j <= 35; j++) {
          const u = j / 35
          for (let i = 0; i <= 250; i++) {
            const t = 1 - i / 250
            const x = (a[0] * (1 - u) + b[0] * u) * t + 1.03 * (1 - t)
            const y = (a[1] * (1 - u) + b[1] * u) * t + 0.58 * (1 - t)
            const z = (a[2] * (1 - u) + b[2] * u) * t
            const edge = j === 0 || j === 35 || i < 2
            ink(
              x,
              y,
              z,
              edge ? 0.93 : (0.035 + t * 0.25) * (0.66 + 0.38 * sin(j * 0.72)),
              edge ? 0.45 : 0,
            )
          }
        }
      }
      for (let j = 0; j < 23; j++) {
        const h = noise() * 0.4
        for (let i = 0; i < 120; i++) {
          const t = i / 120
          ink(-0.65 - t, -0.38 - 0.35 * t + h * (0.1 + t), h, 0.35 * (1 - t))
        }
      }
    },

    badger() {
      // Pairs of tapered fibres sweep from the muzzle to the ears. Leave a
      // dark stripe through each eye and bring the bridge of the nose forward.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 82; j++) {
          const v = j / 81
          const fur = 0.07 + random() ** 2 * 0.32
          for (let i = 0; i <= 160; i++) {
            const t = i / 160
            const brow = sin(PI * t)
            const y = -0.62 + 1.41 * t
            const z = 0.85 - 0.92 * t + 0.16 * brow
            const bridge = (0.09 + t * t * 0.29) * (1 - t ** 11)
            const temple = 0.17 + 0.5 * t + 0.05 * brow
            const cheek = temple + (0.12 + 0.23 * brow) * (1 - t ** 7)
            const x = v < 0.4 ? (v / 0.4) * bridge : temple + ((v - 0.4) / 0.6) * (cheek - temple)
            const rim = j === 32 || j === 33 || j === 81
            ink(side * x, y - x * x * 0.46, z - x * 0.86, rim ? 1.1 : fur, rim ? 0.46 : 0.1)
          }
        }
        for (let j = 0; j < 22; j++) {
          const v = j / 21
          for (let i = 0; i < 130; i++) {
            const t = i / 130
            const x = t * 0.68
            const y = 0.79 - 0.215 * t * t - 0.19 * v * sin(PI * t)
            ink(side * x, y, -0.08 - 0.52 * t, j === 0 ? 1.18 : 0.14 * (1 - v))
          }
        }
        for (let j = 0; j < 18; j++) {
          const r = 0.21 - 0.004 * j
          for (let i = 0; i <= 140; i++) {
            const a = -0.66 + (i / 140) * 3.6
            ink(side * (0.65 + r * cos(a)), 0.57 + r * sin(a), -0.3, j < 2 ? 1.3 : 0.36)
          }
        }
        for (let i = 0; i < 90; i++) {
          const t = i / 90
          const eye = 0.064 * sin(PI * t)
          ink(side * (0.235 + t * 0.25), 0.025 + 0.1 * t + eye, 0.36, 1, 0.75)
          ink(side * (0.235 + t * 0.25), 0.025 + 0.1 * t - eye, 0.36, 0.67, 0.3)
          for (let j = 0; j < 5; j++)
            ink(
              side * (0.21 + t * 0.94),
              -0.53 - 0.04 * j + (0.44 - j * 0.13) * t ** 0.7,
              0.76 - t,
              0.8 - t * 0.72,
            )
        }
        dot(side * 0.35, 0.073, 0.39, 3, 0.08, 0.95)
        dot(side * 0.35, 0.073, 0.39, 1.35, 0.23, 0.1)
      }
      for (let i = 0; i < 1150; i++) {
        const a = random() * TAU
        const r = random() ** 0.17
        ink(
          0.16 * r * cos(a) * (1 + 0.33 * sin(a)),
          -0.69 + 0.1 * r * sin(a),
          0.9,
          0.14 + r ** 12 * 0.6,
        )
      }
    },

    hourglass() {
      // Two blown-glass bells, fine metal rims and grains funnelled through
      // a narrow neck. Tilt the glass in the shader as the viewer drags.
      for (const side of [-1, 1]) {
        for (let j = 0; j < 68; j++) {
          const a = (j * TAU) / 68
          for (let i = 0; i <= 135; i++) {
            const t = i / 135
            const r = 0.047 + 0.53 * (0.5 - 0.5 * cos(PI * t))
            const z = r * sin(a)
            ink(r * cos(a), side * 0.74 * t - z * 0.2, z, 0.12 + 0.6 * cos(a) ** 12, 0.08)
          }
        }
        for (const r of [0.54, 0.59, 0.68, 0.72]) {
          for (let i = 0; i < 480; i++) {
            const a = (i * TAU) / 480
            const z = r * sin(a)
            ink(r * cos(a), side * (r + 0.15) - 0.2 * z, z, r === 0.68 ? 1.25 : 0.52, 0.43)
          }
        }
        for (let i = 0; i < 3300; i++) {
          const t = random()
          const a = random() * TAU
          const r = sqrt(random()) * (side > 0 ? 0.38 * t ** 1.45 : 0.51 * t)
          const z = r * sin(a)
          ink(
            r * cos(a),
            side * (0.42 * t + (side < 0 ? 0.28 : 0.02)) - 0.2 * z,
            z,
            0.14 + random() ** 5,
            0.26,
          )
        }
      }
      for (let i = 0; i < 100; i++) dot(noise() * 0.046, -0.35 * random(), 0, 1.15, 0.016, 0.58)
    },

    print() {
      // U-shaped fingerprint ridges with broken ends and a slight twist.
      for (let j = 0; j < 18; j++) {
        const r = 0.035 + j * 0.036
        const gap = random() * PI
        const ridge = (x: number, y: number, t: number) => {
          const z = 0.55 - r * r - y * y * 0.42
          const curl = sin(5 * y + x * 3) * 0.054 + 0.28 * y
          ink(x + curl, y - x * 0.24, z, 0.65 + 0.21 * sin(t + j * 0.4), 0.1)
        }
        const steps = Math.ceil(r * 440)
        for (let i = 0; i < steps; i++) {
          const t = (i * PI) / steps
          if (j % 3 !== 0 && abs(t - gap) < 0.04) continue
          ridge(cos(t) * r, 0.12 + sin(t) * r * 1.12, t)
        }
        for (const side of [-1, 1]) {
          const length = 0.94 - r * r * 1.32 - 0.11 * random()
          for (let i = 0; i < 140; i++) {
            const t = i / 140
            if ((j % 2 === 0 && t > 0.64 && t < 0.71) || (j % 3 === 1 && t > 0.19 && t < 0.24))
              continue
            ridge((r + 0.12 * t * t) * side, 0.12 - t * length, t * PI)
          }
        }
      }
    },

    exchange() {
      const corner = 0.17
      const halfWidth = 0.66
      const halfHeight = 0.36
      for (const side of [-1, 1]) {
        const plot = (x: number, y: number, z: number, light: number, hot = 0) => {
          const u = -side * 0.42 + x
          const v = side * 0.4 + y
          ink(u * 0.97 + z * 0.22, v - u * 0.07 - z * 0.12, side * 0.34 + z - u * 0.16, light, hot)
        }
        const outline: [number, number][] = []
        const line = (ax: number, ay: number, bx: number, by: number) => {
          const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 170)
          for (let i = 0; i < steps; i++)
            outline.push([ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps])
        }
        const arc = (cx: number, cy: number, from: number) => {
          for (let i = 0; i < 44; i++) {
            const a = from + ((i / 44) * PI) / 2
            outline.push([cx + corner * cos(a), cy + corner * sin(a)])
          }
        }
        const w = halfWidth - corner
        const h = halfHeight - corner
        arc(w, h, 0)
        line(w, halfHeight, -w, halfHeight)
        arc(-w, h, PI / 2)
        line(-halfWidth, h, -halfWidth, -h)
        arc(-w, -h, PI)
        line(-w, -halfHeight, -w + 0.05, -halfHeight)
        line(-w + 0.05, -halfHeight, -w - 0.06, -halfHeight - 0.24)
        line(-w - 0.06, -halfHeight - 0.24, -w + 0.33, -halfHeight)
        line(-w + 0.33, -halfHeight, w, -halfHeight)
        arc(w, -h, -PI / 2)
        line(halfWidth, -h, halfWidth, h)
        for (let layer = 0; layer < 11; layer++) {
          const rim = layer === 0 || layer === 10
          for (const [x, y] of outline)
            plot(
              -side * x,
              side * y,
              -layer * 0.021,
              rim ? 1.05 - layer * 0.05 : 0.2,
              rim ? 0.42 : 0,
            )
        }
        for (let j = -16; j <= 16; j++) {
          const y = (j / 17) * halfHeight
          const inset = Math.max(0, abs(y) - h)
          const reach = w + sqrt(corner * corner - inset * inset)
          for (let i = -120; i <= 120; i++) plot((i / 120) * reach, y, 0, 0.12)
        }
        for (let row = 0; row < 3; row++) {
          const y = 0.17 - row * 0.17
          let x = -0.49
          const end = [0.46, 0.38, 0.08][row]
          while (x < end) {
            const word = Math.min(end - x, 0.07 + random() * 0.17)
            for (let i = 0; i < word * 230; i++)
              for (let k = 0; k < 4; k++) plot(x + i / 230, y + k * 0.011, 0.02, 0.62, 0.5)
            x += word + 0.045
          }
        }
        for (let j = 0; j < 9; j++) {
          const spread = 1 + j * 0.028
          for (let i = 0; i <= 210; i++) {
            const t = i / 210
            const a = -0.12 + t * 1.12
            ink(
              side * 1.34 * spread * cos(a),
              side * 0.86 * spread * sin(a),
              side * (0.34 - t * 0.68),
              (0.62 / (1 + j * 0.5)) * sin(PI * t) ** 0.6,
              0.2,
            )
          }
        }
      }
    },

    house() {
      const turn = 0.52
      const plot = (x: number, y: number, z: number, light: number, hot = 0) => {
        const u = x * cos(turn) - z * sin(turn)
        const w = x * sin(turn) + z * cos(turn)
        ink(u - 0.06, y - w * 0.13, w, light, hot)
      }
      const width = 0.64
      const depth = 0.62
      const floor = -0.8
      const eaves = 0.44
      const peak = 0.94
      const columns = 5
      const rows = 6
      const pane = [0.078, 0.066]
      const windows: {x: number; y: number; lit: boolean}[] = []
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++)
          windows.push({
            x: (column - 2) * 0.235,
            y: floor + 0.15 + row * 0.2,
            lit: row * columns + column < 23,
          })
      const clear = (x: number, y: number) =>
        windows.every(item => abs(x - item.x) > pane[0] || abs(y - item.y) > pane[1])
      for (let j = 0; j <= 58; j++) {
        const y = floor + ((peak - floor) * j) / 58
        const reach = y < eaves ? width : (width * (peak - y)) / (peak - eaves)
        const steps = Math.ceil(reach * 260)
        for (let i = -steps; i <= steps; i++) {
          const x = (i / Math.max(1, steps)) * reach
          if (clear(x, y)) plot(x, y, depth, 0.17)
        }
        if (y <= eaves)
          for (let i = 0; i <= 130; i++) plot(width, y, depth - (i / 130) * 2 * depth, 0.12)
      }
      const edge = (a: number[], b: number[], light: number) => {
        for (let i = 0; i <= 260; i++) {
          const t = i / 260
          for (let k = 0; k < 2; k++)
            plot(
              a[0] + (b[0] - a[0]) * t,
              a[1] + (b[1] - a[1]) * t + k * 0.01,
              a[2] + (b[2] - a[2]) * t,
              light,
              0.35,
            )
        }
      }
      for (const side of [-1, 1]) {
        edge([side * width, floor, depth], [side * width, eaves, depth], 0.9)
        edge([side * (width + 0.09), eaves - 0.07, depth], [0, peak, depth], 1.2)
      }
      edge([-width, floor, depth], [width, floor, depth], 0.9)
      edge([width, floor, depth], [width, floor, -depth], 0.6)
      edge([width, floor, -depth], [width, eaves, -depth], 0.55)
      edge([width + 0.09, eaves - 0.07, depth], [width + 0.09, eaves - 0.07, -depth], 0.8)
      edge([0, peak, depth], [0, peak, -depth], 1)
      edge([width + 0.09, eaves - 0.07, -depth], [0, peak, -depth], 0.6)
      for (let j = 1; j < 26; j++) {
        const t = j / 26
        for (let i = 0; i <= 150; i++)
          plot(
            (width + 0.09) * t,
            peak + (eaves - 0.07 - peak) * t,
            depth - (i / 150) * 2 * depth,
            0.24,
          )
      }
      for (const {x, y, lit} of windows) {
        for (let i = -20; i <= 20; i++) {
          const t = i / 20
          for (const side of [-1, 1]) {
            plot(x + t * pane[0], y + side * pane[1], depth, lit ? 0.9 : 0.34, lit ? 0.6 : 0)
            plot(x + side * pane[0], y + t * pane[1], depth, lit ? 0.9 : 0.34, lit ? 0.6 : 0)
          }
        }
        if (!lit) continue
        for (let i = 0; i < 330; i++)
          plot(x + noise() * 2 * pane[0], y + noise() * 2 * pane[1], depth, 0.62, 0.6)
        const u = x * cos(turn) - depth * sin(turn) - 0.06
        const w = x * sin(turn) + depth * cos(turn)
        dot(u, y - w * 0.13, w, 0.34, 0.32, 0.25)
      }
      for (let j = 0; j < 15; j++) {
        const z = depth + 0.34 - j * 0.12
        for (let i = -170; i <= 170; i++) {
          const x = i / 105
          if (abs(x) < width && abs(z) < depth) continue
          plot(x, floor, z, 0.3 * Math.max(0, 1 - (x / 1.62) ** 2))
        }
      }
    },

    purse() {
      const mouth = 0.03
      const plot = (x: number, y: number, z: number, light: number, hot = 0) =>
        ink(x, y - z * 0.3, z, light, hot)
      const neck = 0.8
      for (let j = 0; j < 104; j++) {
        const a = (j * TAU) / 104
        const front = sin(a) > -0.15
        for (let i = 0; i <= 150; i++) {
          const t = i / 150
          const pleat = 1 + 0.035 * sin(a * 13) * (1 - t)
          const bend = neck + (PI - neck) * t
          const r = 0.98 * sin(bend) * pleat
          plot(
            r * cos(a),
            mouth - 0.5 * (cos(neck) - cos(bend)),
            r * 0.55 * sin(a),
            (front ? 0.16 + 0.44 * abs(cos(a)) ** 6 : 0.05) * (0.75 + 0.35 * sin(a * 13)),
            0.05,
          )
        }
      }
      for (let k = 0; k < 9; k++) {
        const b = (k / 9) * TAU
        for (let i = 0; i < 560; i++) {
          const a = (i * TAU) / 560
          const r = 0.73 + 0.034 * cos(b)
          plot(
            r * cos(a),
            mouth + 0.02 + 0.034 * sin(b),
            r * 0.55 * sin(a),
            sin(a) > 0 ? 0.72 : 0.42,
            0.5,
          )
        }
      }
      for (const side of [-1, 1])
        for (let i = 0; i < 420; i++) {
          const a = random() * TAU
          const h = 2 * random() - 1
          const r = sqrt(1 - h * h) * 0.062
          plot(side * 0.062 + r * cos(a), mouth + 0.1 + h * 0.062, 0.42 + r * sin(a), 0.7, 0.6)
        }
      const coin = (
        cx: number,
        cy: number,
        cz: number,
        size: number,
        yaw: number,
        roll: number,
        cut: number,
      ) => {
        const face = (x: number, y: number, z: number, light: number, hot: number) => {
          const u = x * cos(yaw) + z * sin(yaw)
          const px = cx + size * (u * cos(roll) - y * sin(roll))
          const py = cy + size * (u * sin(roll) + y * cos(roll))
          if (py > cut) ink(px, py, cz + size * (z * cos(yaw) - x * sin(yaw)), light, hot)
        }
        const steps = Math.ceil(size * 1150)
        for (let i = 0; i < steps; i++) {
          const a = (i * TAU) / steps
          for (let k = 0; k < 6; k++) face(cos(a), sin(a), -k * 0.024, k === 0 ? 1.1 : 0.36, 0.5)
          face(0.94 * cos(a), 0.94 * sin(a), 0, 0.5, 0.3)
          face(0.76 * cos(a), 0.76 * sin(a), 0, 0.85, 0.4)
        }
        for (let j = -22; j <= 22; j++) {
          const y = (j / 23) * 0.76
          const reach = sqrt(0.5776 - y * y)
          const count = Math.ceil(reach * size * 230)
          for (let i = -count; i <= count; i++) face((i / count) * reach, y, 0, 0.13, 0.1)
        }
        for (let i = 0; i <= steps / 2; i++) {
          const t = (i / steps) * 2
          for (let k = 0; k < 5; k++) {
            const r = 0.185 + k * 0.014
            const a = 0.35 + t * (1.5 * PI - 0.35)
            face(r * 1.15 * cos(a), 0.2 + r * sin(a), 0, 0.85, 0.7)
            face(-r * 1.15 * cos(a), -0.2 - r * sin(a), 0, 0.85, 0.7)
            if (t < 0.2)
              for (const side of [-1, 1]) face((k - 2) * 0.014, side * (0.4 + t), 0, 0.85, 0.7)
          }
        }
      }
      coin(0, 0.36, 0, 0.43, 0.16, -0.12, 0.02)
      coin(-0.79, 0.62, 0.1, 0.17, 0.85, 0.4, -1)
      coin(0.83, 0.5, -0.1, 0.145, -0.95, -0.35, -1)
    },
  }
  drawings[name]()
  return points.subarray(0, cursor)
}
