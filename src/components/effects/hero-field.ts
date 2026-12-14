import {glyphAtlas} from './glyph-atlas'
import {createProgram, ratio, resize, uniforms, visibleLoop} from './gl'
import {
  gasVertex,
  gasFragment,
  gasProfiles,
  ribbons,
  pointVertex,
  pointFragment,
  particles,
} from './accretion'

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function mountHeroField(host: HTMLElement) {
  const canvas = host.querySelector('canvas')!
  const orbit = host.querySelector<HTMLButtonElement>('.orbit')!
  const reset = host.querySelector<HTMLButtonElement>('[data-reset]')!
  const ascii = host.querySelector<HTMLButtonElement>('[data-ascii]')!
  const pause = host.querySelector<HTMLButtonElement>('[data-pause]')!
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })
  if (!gl) return

  const gas = createProgram(gl, gasVertex, gasFragment)
  const sprites = createProgram(gl, pointVertex, pointFragment)
  if (!gas || !sprites) return

  const texture = (unit: number) => {
    const tex = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return tex
  }

  const gradient = texture(0)
  const profile = gasProfiles()
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    profile.width,
    4,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    profile.data,
  )
  const atlas = texture(1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphAtlas())
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.useProgram(sprites)
  gl.uniform1i(gl.getUniformLocation(sprites, 'u_atlas'), 1)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)

  const mesh = ribbons()
  const stripBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, stripBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
  const pointBuffer = gl.createBuffer()
  const strip = gl.getAttribLocation(gas, 'a_orbit')
  const path = gl.getAttribLocation(sprites, 'a_path')
  const ink = gl.getAttribLocation(sprites, 'a_ink')
  const names = ['u_view', 'u_pose', 'u_time', 'u_mouse', 'u_wave', 'u_ascii']
  const gasUniforms = uniforms(gl, gas, names)
  const pointUniforms = uniforms(gl, sprites, names)

  let width = 0,
    height = 0,
    radius = 0,
    center = 0,
    count = 0,
    idleCount = 0
  let compact: boolean | undefined
  const layout = () => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const stacked = width === host.clientWidth
    center = width * (stacked ? 0.5 : 0.61)
    radius = stacked
      ? Math.min(width * 0.313, height * 0.3)
      : Math.min(width * 0.226, height * 0.265)
    // Cap the actual pixel count, including on high-DPI and ultrawide displays.
    const scale = Math.min(ratio(), Math.sqrt(1_650_000 / (width * height)))
    resize(canvas, scale, width, height)
    gl.viewport(0, 0, canvas.width, canvas.height)
    const smallDisk = radius < 155
    if (compact !== smallDisk) {
      compact = smallDisk
      const points = particles(compact)
      count = points.data.length / 8
      idleCount = points.idleCount
      gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, points.data, gl.STATIC_DRAW)
    }
  }

  let time = 0,
    previous = 0,
    paused = false,
    mode = 0,
    blend = 0
  const initial = {roll: 0.275, tilt: 0.16, x: 0, y: 0, presence: 0}
  const pose = {...initial}
  const target = {...pose}
  const wave = {x: 0, y: 0, start: -10}
  let drag:
    {id: number; x: number; y: number; roll: number; tilt: number; moved: boolean} | undefined

  let ready = false
  const set = (program: WebGLProgram, u: typeof gasUniforms) => {
    gl.useProgram(program)
    gl.uniform4f(
      u.u_view,
      (2 * radius) / width,
      (2 * radius) / height,
      (2 * center) / width - 1,
      (radius * canvas.width) / width,
    )
    gl.uniform3f(u.u_pose, Math.cos(pose.roll), Math.sin(pose.roll), pose.tilt)
    gl.uniform1f(u.u_time, time)
    gl.uniform3f(u.u_mouse, pose.x, pose.y, pose.presence)
    gl.uniform3f(u.u_wave, wave.x, wave.y, time - wave.start)
    gl.uniform1f(u.u_ascii, blend)
  }

  const {stop, wake} = visibleLoop(canvas, now => {
    if (!width || !height) return false
    const dt = paused ? 0 : Math.min(0.05, (now - previous) / 1000)
    previous = now
    time += dt
    const ease = 1 - Math.exp(-12 * dt)
    pose.roll += (target.roll + target.x * target.presence * 0.023 - pose.roll) * ease
    pose.tilt += (target.tilt + target.y * target.presence * 0.022 - pose.tilt) * ease
    pose.x += (target.x - pose.x) * ease
    pose.y += (target.y - pose.y) * ease
    pose.presence += (target.presence - pose.presence) * ease
    blend += (mode - blend) * (paused ? 1 : 1 - Math.exp(-7 * dt))
    gl.clear(gl.COLOR_BUFFER_BIT)
    set(gas, gasUniforms)
    gl.bindBuffer(gl.ARRAY_BUFFER, stripBuffer)
    gl.enableVertexAttribArray(strip)
    gl.vertexAttribPointer(strip, 3, gl.FLOAT, false, 0, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.length / 3)
    gl.disableVertexAttribArray(strip)

    set(sprites, pointUniforms)
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer)
    gl.enableVertexAttribArray(path)
    gl.vertexAttribPointer(path, 4, gl.FLOAT, false, 32, 0)
    gl.enableVertexAttribArray(ink)
    gl.vertexAttribPointer(ink, 4, gl.FLOAT, false, 32, 16)
    gl.drawArrays(gl.POINTS, 0, time - wave.start < 0.42 ? count : idleCount)
    gl.disableVertexAttribArray(ink)
    gl.disableVertexAttribArray(path)
    if (!ready) {
      host.classList.add('live')
      orbit.disabled = false
      ready = true
    }
    return !paused
  })
  const observer = new ResizeObserver(() => {
    layout()
    wake()
  })
  observer.observe(canvas)

  const controller = new AbortController()
  const options = {signal: controller.signal}
  const adjust = (roll: number, tilt: number) => {
    target.roll = clamp(roll, -0.65, 0.95)
    target.tilt = clamp(tilt, 0.08, 0.39)
    if (!host.classList.contains('adjusted')) host.classList.add('adjusted')
  }
  const resetView = () => {
    Object.assign(target, initial)
    if (paused) Object.assign(pose, initial)
    if (document.activeElement === reset) (paused ? pause : orbit).focus({preventScroll: true})
    host.classList.remove('adjusted')
    wake()
  }
  reset.addEventListener('click', resetView, options)

  orbit.addEventListener(
    'keydown',
    event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      switch (event.key) {
        case 'ArrowLeft':
          adjust(target.roll - 0.1, target.tilt)
          break
        case 'ArrowRight':
          adjust(target.roll + 0.1, target.tilt)
          break
        case 'ArrowUp':
          adjust(target.roll, target.tilt - 0.04)
          break
        case 'ArrowDown':
          adjust(target.roll, target.tilt + 0.04)
          break
        case 'Home':
          resetView()
          break
        default:
          return
      }
      event.preventDefault()
    },
    options,
  )
  orbit.addEventListener(
    'click',
    event => {
      // Keyboard and assistive technology activation starts at the shadow.
      if (!event.detail) Object.assign(wave, {x: 0, y: 0, start: time})
    },
    options,
  )
  const track = (event: PointerEvent) => {
    target.x = (event.offsetX - center) / radius
    target.y = (height / 2 - event.offsetY) / radius
    target.presence = 1
  }
  orbit.addEventListener(
    'pointerdown',
    event => {
      if (paused || event.button !== 0 || !event.isPrimary) return
      orbit.setPointerCapture(event.pointerId)
      track(event)
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        roll: target.roll,
        tilt: target.tilt,
        moved: false,
      }
    },
    options,
  )
  orbit.addEventListener(
    'pointermove',
    event => {
      if (paused || !event.isPrimary) return
      track(event)
      if (drag && drag.id === event.pointerId) {
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        if (!drag.moved) {
          // Let a vertical pan scroll the page without nudging the orbit.
          if (event.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) return
          if (Math.hypot(dx, dy) < 6) return
        }
        drag.moved = true
        adjust(drag.roll + (dx * 0.9) / radius, drag.tilt + (dy * 0.24) / radius)
      }
    },
    options,
  )
  orbit.addEventListener(
    'pointerup',
    event => {
      if (!drag || drag.id !== event.pointerId) return
      if (!drag.moved) {
        wave.x = target.x
        wave.y = target.y
        wave.start = time
      }
      drag = undefined
      if (event.pointerType === 'touch') target.presence = 0
    },
    options,
  )
  orbit.addEventListener(
    'pointercancel',
    () => {
      drag = undefined
      target.presence = 0
    },
    options,
  )
  orbit.addEventListener(
    'pointerleave',
    () => {
      target.presence = 0
    },
    options,
  )
  ascii.setAttribute('aria-pressed', 'false')
  ascii.addEventListener(
    'click',
    () => {
      mode = 1 - mode
      ascii.setAttribute('aria-pressed', String(!!mode))
      wake()
    },
    options,
  )

  const updatePause = () => {
    orbit.disabled = paused
    host.classList.toggle('paused', paused)
    pause.title = paused ? 'Resume animation' : 'Pause animation'
    pause.setAttribute('aria-label', pause.title)
  }
  updatePause()
  pause.addEventListener(
    'click',
    () => {
      paused = !paused
      updatePause()
      wake()
    },
    options,
  )

  const dispose = () => {
    stop()
    controller.abort()
    observer.disconnect()
    orbit.disabled = true
    host.classList.remove('live', 'adjusted')
    gl.deleteTexture(gradient)
    gl.deleteTexture(atlas)
    gl.deleteProgram(gas)
    gl.deleteProgram(sprites)
    gl.deleteBuffer(pointBuffer)
    gl.deleteBuffer(stripBuffer)
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      dispose()
      host.classList.add('static')
    },
    options,
  )
  return dispose
}
