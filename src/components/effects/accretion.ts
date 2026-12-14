// Distances are in shadow radii. The back of the disk appears twice through
// the lens, as an arch above the shadow and a much fainter arc below it.
// Both the gas and the individual glyphs use this projection.
// Band indices in the buffers and shaders are upper arc, lower arc, disk,
// photon ring, stars and the short-lived sparks at the start of a pulse.
const projection = `
  uniform vec4 u_view;  // clip scale xy, centre x, radius in pixels
  uniform vec3 u_pose;  // roll cos/sin, inclination
  uniform float u_time;
  uniform float u_ascii;
  uniform vec3 u_wave;  // origin and elapsed time
  uniform vec3 u_mouse;

  const float PI = 3.14159265;
  vec2 orbit(float band, float t, float s) {
    vec2 p;
    float tilt = u_pose.z;
    if (band < 1.5) {
      float extent = band < 0.5 ? 0.12 + tilt * 1.15 : -tilt;
      float a = t * (PI + 2.0 * extent) - extent;
      vec2 v = vec2(cos(a), sin(a));
      float flare = 1.0 - v.y;
      float r = 1.025 + s * (band < 0.5 ? 0.76 : 0.42);
      p = v * (r + s * flare * flare * 0.48);
      p.y *= band < 0.5 ? 0.95 + tilt * 0.30 : -1.03 + tilt * 0.22;
    } else if (band < 2.5) {
      // Foreshortened front face. Outer orbits bow further out as the
      // viewer moves above the disk plane.
      float x = (t - 0.5) * 8.0;
      float depth = inversesqrt(1.0 + 0.34 * x * x);
      float y = (1.08 + s * 2.85) * tilt * depth + (s - 0.36) * 0.26;
      p = vec2(x, -y);
    } else {
      float a = t * (2.0 * PI);
      p = vec2(cos(a), sin(a)) * (0.5 + 2.0 * s);
    }
    return mat2(u_pose.x, u_pose.y, -u_pose.y, u_pose.x) * p;
  }

  float beam(float band, float t) {
    if (band < 1.5) {
      float side = 1.0 - t;
      return smoothstep(0.0, 0.105, min(t, side)) * (0.47 + 0.94 * side * side)
        * (band < 0.5 ? 1.0 : 0.46);
    }
    if (band < 2.5) {
      float x = (t - 0.5) * 8.0;
      float d = x - 1.18;
      return (0.60 + 0.86 / (1.0 + d * d * 3.0)) * (1.0 - smoothstep(1.45, 3.9, abs(x)));
    }
    return 0.72 + 0.25 * cos(t * 2.0 * PI - 0.38);
  }

  float pulse(vec2 p) {
    if (u_wave.z > 1.82) return 0.0;
    float wave = length(p - u_wave.xy) - 2.3 * u_wave.z;
    return (1.0 - smoothstep(0.0, 0.44, abs(wave))) * max(0.0, 1.0 - u_wave.z * 0.55);
  }

  vec4 clip(vec2 p) {
    return vec4(p * u_view.xy + vec2(u_view.z, 0.0), 0.0, 1.0);
  }
`

export const gasVertex =
  projection +
  `
  attribute vec3 a_orbit;
  varying vec2 v_uv;
  varying float v_light;
  void main() {
    float band = a_orbit.x;
    float t = a_orbit.y;
    vec2 p = orbit(band, t, a_orbit.z);
    float flash = pulse(p);
    float light = beam(band, t);
    float phase = t * 26.0 + u_time * (band < 1.5 ? -0.85 : 0.88);
    float shimmer = 0.94 + 0.08 * sin(phase) + 0.04 * sin(phase * 2.27);
    float ripple = band > 2.5 ? 0.0 : sin(phase * 1.6 + sin(phase)) * 0.005;
    v_light = light * (shimmer + flash) * (1.0 - u_ascii * (band > 2.5 ? 0.72 : 0.96));
    v_uv = vec2(a_orbit.z + ripple, (band + 0.5) * 0.25);
    gl_Position = clip(p);
  }
`

export const gasFragment = `
  precision highp float;
  uniform sampler2D u_gas;
  varying vec2 v_uv;
  varying float v_light;
  void main() {
    gl_FragColor = vec4(texture2D(u_gas, v_uv).rgb * v_light, 1.0);
  }
`

// Each band is a strip with one emission profile across its width. The
// expensive glow and the fine parallel filaments are baked once at mount.
export function gasProfiles() {
  const width = 2048
  const data = new Uint8Array(width * 4 * 4)
  for (let i = 0; i < width; i++) {
    const s = (i + 0.5) / width
    const glow = (center: number, spread: number) => Math.exp(-Math.abs(s - center) / spread)
    const edge = Math.min(1, s * 12, (1 - s) * 10)
    const fibers = Math.sin(s * 200 + Math.sin(s * 77) * 3) * 0.11 + Math.sin(s * 525) * 0.06
    const write = (row: number, hot: number, amber: number, haze: number) => {
      const index = (row * width + i) * 4
      data[index] = Math.min(255, (hot + amber + haze) * 255 * edge)
      data[index + 1] = Math.min(255, (hot * 0.94 + amber * 0.56 + haze * 0.39) * 255 * edge)
      data[index + 2] = Math.min(255, (hot * 0.91 + amber * 0.28 + haze * 0.2) * 255 * edge)
      data[index + 3] = 255
    }
    const arch = glow(0.24, 0.12) * (0.62 + fibers)
    const lines = glow(0.16, 0.009) + 0.8 * glow(0.26, 0.018) + 0.5 * glow(0.39, 0.006)
    write(0, lines * 0.84, arch + 0.24 * glow(0.55, 0.01), glow(0.31, 0.34) * 0.26)
    write(1, lines * 0.48, arch * 0.76, glow(0.3, 0.23) * 0.23)
    const disk = glow(0.34, 0.13) * (0.6 + fibers)
    const jet = glow(0.34, 0.031) + 0.67 * glow(0.21, 0.012) + 0.28 * glow(0.49, 0.007)
    write(2, jet, disk, glow(0.34, 0.29) * 0.29)
    write(
      3,
      glow(0.25, 0.003) * 1.45,
      glow(0.25, 0.023) * 0.64,
      glow(0.26, s < 0.25 ? 0.046 : 0.28) * 0.34,
    )
  }
  return {width, data}
}

export function ribbons() {
  const vertices: number[] = []
  // Degenerate triangles join the four strips in a single draw.
  for (const band of [3, 0, 1, 2]) {
    if (vertices.length) vertices.push(...vertices.slice(-3), band, 0, 0)
    for (let i = 0; i <= 256; i++) vertices.push(band, i / 256, 0, band, i / 256, 1)
  }
  return new Float32Array(vertices)
}

export const pointVertex =
  projection +
  `
  attribute vec4 a_path; // band, angle, radius, angular speed
  attribute vec4 a_ink;  // sprite, size, opacity, ASCII-only
  varying vec3 v_color;
  varying float v_sprite;

  void main() {
    float band = a_path.x;
    float t = fract(a_path.y + a_path.w * u_time);
    float s = a_path.z;
    bool star = band > 3.5;
    bool dust = a_ink.x < 1.5;
    vec2 p;
    float light;
    if (band > 4.5) {
      float angle = a_path.y * 2.0 * PI + u_wave.z * a_path.w;
      p = u_wave.xy + vec2(cos(angle),sin(angle)) * (0.025 + 2.3 * u_wave.z) * s;
      light = 1.0 - smoothstep(0.0, 0.42, u_wave.z);
    } else if (star) {
      p = a_path.yz;
      light = smoothstep(1.02, 1.5, length(p)) *
        (0.78 + 0.22 * sin(a_path.w * u_time + p.x * 8.0));
    } else {
      p = orbit(band, t, s);
      light = beam(band, t);
    }
    vec2 d = u_mouse.xy - p;
    float pull = u_mouse.z * max(0.0, 1.0 - dot(d,d) * 2.5);
    if (star) pull *= band > 4.5 ? 0.0 : 0.32;
    float flash = band > 4.5 ? 0.0 : pulse(p);
    p += (d + vec2(-d.y, d.x)) * pull * 0.32 + (p - u_wave.xy) * flash * 0.13;
    gl_Position = clip(p);

    float size = a_ink.y * (1.0 + pull * 0.37 + flash * 0.28);
    gl_PointSize = max(1.0, size * clamp(u_view.w, 100.0, 490.0));
    v_sprite = a_ink.x;
    float heat = clamp(0.2 + light * 0.42 + pull + flash + 0.16 * sin(a_ink.x * 3.0), 0.0, 1.0);
    vec3 color = mix(vec3(1.0,0.40,0.13), vec3(1.0,0.95,0.81), heat * heat);
    float brightness = a_ink.z * (light + 0.74 * pull + 0.60 * flash);
    if (a_ink.w > 0.5) brightness *= max(u_ascii, max(pull, flash));
    if (!dust) brightness *= 1.0 + 0.34 * u_ascii;
    v_color = (star ? vec3(1.0,0.9,0.84) : color) * brightness;
  }
`

export const pointFragment = `
  precision mediump float;
  varying vec3 v_color;
  varying float v_sprite;
  uniform sampler2D u_atlas;
  void main() {
    vec2 uv = vec2((gl_PointCoord.x + v_sprite) / 16.0, gl_PointCoord.y);
    gl_FragColor = vec4(texture2D(u_atlas, uv).a * v_color, 1.0);
  }
`

export function particles(mobile: boolean) {
  const points: number[] = []
  let seed = 123
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const density = mobile ? 0.69 : 1

  // Fixed stars surround the moving disk. They disappear behind the shadow.
  for (let i = 0; i < 1300 * density; i++) {
    const sparkle = i % 83 === 0
    points.push(
      4,
      rand() * 6 - 3.6,
      rand() * 5 - 2.5,
      rand() * 1.5,
      sparkle ? 1 : 0,
      sparkle ? 0.055 : 0.004 + rand() ** 3 * 0.012,
      0.2 + rand() * 0.85,
      0,
    )
  }

  for (const band of [0, 1, 2, 3]) {
    const speed = [0.054, 0.056, 0.048, 0.045][band]
    for (let i = 0; i < (band === 2 ? 3200 : 1350) * density; i++) {
      const s = band === 3 ? 0.25 + rand() ** 3 * 0.26 : rand() ** 1.5
      points.push(
        band,
        rand(),
        s,
        speed * (1.24 - s * 0.77),
        0,
        0.005 + rand() ** 4 * 0.017,
        (1.15 - s) * (0.36 + rand() * 1.33),
        0,
      )
    }
  }

  // Phase offsets and a constant speed within each lane keep type legible
  // while neighbouring lanes shear past one another.
  for (const band of [0, 1, 2, 3]) {
    const lanes = Math.round([10, 5, 8, 1][band] * density)
    for (let lane = 0; lane < lanes; lane++) {
      const s = band === 3 ? 0.247 : (lane + 0.5) / lanes
      const phase = rand()
      const step = [0.035, 0.039, 0.031, 0.035][band] * (1.3 - 0.85 * s)
      const count = Math.floor([64 + 44 * s, 50 + 16 * s, 166, 110][band] * density)
      for (let i = 0; i < count; i++) {
        const bright = 1 - Math.abs(s - 0.32)
        const glyph = Math.floor(2 + rand() * 7 + bright * 6.95)
        const extra = rand() > bright * 0.84 || band === 3
        points.push(
          band,
          phase + i / count,
          s,
          step,
          glyph,
          (0.071 + rand() * 0.016) / density,
          (0.79 + rand() * 0.53) * bright,
          Number(extra),
        )
      }
    }
  }
  // Keep sparks at the end so idle frames can omit them from the draw.
  const idleCount = points.length / 8
  for (let i = 0; i < 96; i++) {
    points.push(5, i / 96, 1 - rand() ** 3 * 0.4, rand() * 2, 0, 0.018, 0.5 + rand(), 0)
  }
  return {data: new Float32Array(points), idleCount}
}
