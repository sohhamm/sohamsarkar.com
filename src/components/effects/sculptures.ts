// Each drawing is a set of filaments sampled in 3D. The visible frame is
// ±1 vertically, with positive Z towards the viewer. One point holds
// xyz, light, diameter, colour temperature and sprite index.
const {sin, cos, PI, exp, abs, sqrt} = Math
const TAU = 2 * PI
export type Sculpture =
  'bloom' | 'layers' | 'helix' | 'split' | 'pulse' | 'iris' | 'flight' | 'print'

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
  }
  drawings[name]()
  return points.subarray(0, cursor)
}
