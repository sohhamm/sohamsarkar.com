import {createProgram, ratio, uniforms} from './gl'
import {glyphAtlas} from './glyph-atlas'
import {sculpture, type Sculpture} from './sculptures'

// Per-form movement runs in the same vertex pass as the camera turn.
const forms: Record<Sculpture, number> = {
  bloom: 0,
  layers: 1,
  helix: 2,
  split: 3,
  pulse: 4,
  iris: 5,
  flight: 6,
  print: 7,
  badger: 8,
  hourglass: 9,
  exchange: 10,
  house: 11,
  purse: 12,
}
const vertex = `
  attribute vec3 a_pos;
  attribute vec4 a_style;
  uniform vec3 u_ink;
  uniform vec3 u_view;
  uniform vec3 u_turn;
  uniform int u_form;
  uniform vec2 u_point;
  varying vec3 v_color;
  varying float v_sprite;

  void main(){
    vec3 p = a_pos;
    float open = u_turn.z;
    float gleam = 0.0;
    if (u_form == ${forms.bloom}) {
      float tip = smoothstep(-0.56,0.68,p.y+0.25*p.z);
      p.xz *= 1.0+open*tip*0.44;
      p.y -= open*tip*length(p.xz)*0.19;
    } else if (u_form == ${forms.layers}) {
      p.y += open*0.34*(p.y+0.405*p.z-0.032);
    } else if (u_form == ${forms.helix}) {
      float a = 0.95*open + 0.45*u_turn.x;
      float y = p.y - p.x*0.18;
      p.yz = vec2(cos(a)*y-sin(a)*p.z+p.x*0.18,sin(a)*y+cos(a)*p.z);
    } else if (u_form == ${forms.split}) {
      vec2 axis = vec2(0.934,0.36);
      float cut = dot(p.xy,axis)-0.23*p.z;
      p.xy += axis * (floor(cut/0.596)+0.5)*0.144*open;
    } else if (u_form == ${forms.pulse}) {
      p.y += 0.18*open*sin(9.0*p.x - 3.5*p.z + u_turn.x*12.0);
    } else if (u_form == ${forms.iris} && p.z>0.0) {
      p.xy += vec2(0.9*u_turn.x,0.22*u_turn.y);
    } else if (u_form == ${forms.flight}) {
      p.xy += open*vec2(0.18,0.1);
      p.z += p.y*u_turn.x;
    } else if (u_form == ${forms.print}) {
      gleam = open * (1.0-smoothstep(0.0,0.18,abs(p.y-2.8*u_turn.y)));
    } else if (u_form == ${forms.badger}) {
      float snout = smoothstep(0.25,0.88,p.z);
      p.xy += snout * vec2(0.32*u_turn.x,0.2*u_turn.y);
      gleam = open * (1.0-smoothstep(0.0,0.24,abs(p.y+0.68-1.36*open)));
    } else if (u_form == ${forms.hourglass}) {
      float a = 0.16 + u_turn.x*0.82 - 0.28*open;
      p.xy = mat2(cos(a),sin(a),-sin(a),cos(a)) * p.xy;
      gleam = open * (1.0-smoothstep(0.0,0.32,abs(p.y-0.68+1.36*open)));
    } else if (u_form == ${forms.exchange}) {
      float side = clamp(p.z*2.6,-1.0,1.0);
      p.x += side*open*0.16;
      p.z += side*open*0.12;
    } else if (u_form == ${forms.house}) {
      gleam = open*2.4*a_style.z;
    } else if (u_form == ${forms.purse}) {
      p.y += open*0.13*smoothstep(0.2,0.42,p.y);
    }
    // Turn around the local axes, preserving depth and foreshortening.
    vec2 c = cos(u_turn.xy), s = sin(u_turn.xy);
    p.xz = mat2(c.x,-s.x,s.x,c.x) * p.xz;
    p.yz = mat2(c.y,-s.y,s.y,c.y) * p.yz;
    vec2 xy = p.xy * (0.93-0.08*u_turn.z) / (1.0 - 0.065*p.z);
    vec2 d = xy - u_point;
    float influence = u_turn.z * max(0.0,1.0-dot(d,d)*1.8);
    xy += d * influence*influence * 0.19;
    xy.y += 0.03*u_turn.z;
    float depth = clamp(0.6 + p.z*0.52,0.12,1.0);
    // Scale by the original intensity so the low-opacity halo stays subtle.
    float light = a_style.x * (1.0 + influence*0.22 + gleam*0.85) * depth;
    float white = clamp(a_style.z+0.14*influence+0.18*p.z,0.0,1.0);
    vec3 pigment = mix(u_ink*u_ink, u_ink, depth);
    v_color = mix(pigment, vec3(1.0,0.97,0.93), white)*light;
    v_sprite = a_style.w;
    gl_PointSize = max(1.0,a_style.y*u_view.z*(1.0+0.13*influence));
    gl_Position = vec4(xy*u_view.xy,0.0,1.0);
  }
`

const fragment = `
  precision mediump float;
  uniform sampler2D u_atlas;
  varying vec3 v_color;
  varying float v_sprite;
  void main(){
    vec2 uv = vec2((gl_PointCoord.x+v_sprite)/16.0,gl_PointCoord.y);
    gl_FragColor = vec4(v_color*texture2D(u_atlas,uv).a,1.0);
  }
`

// All drawings share one small render target. Snapshot each visible
// pose once. Only the card under the pointer needs subsequent frames.
export function mountGallery(host: HTMLElement) {
  const views = host.querySelector<HTMLElement>('.views')!
  const surface = document.createElement('canvas')
  const gl = surface.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'low-power',
  })
  const program = gl && createProgram(gl, vertex, fragment)
  if (!gl || !program) {
    host.removeAttribute('data-view')
    return
  }
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  const atlas = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, atlas)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphAtlas())
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const position = gl.getAttribLocation(program, 'a_pos')
  const style = gl.getAttribLocation(program, 'a_style')
  gl.enableVertexAttribArray(position)
  gl.enableVertexAttribArray(style)
  const u = uniforms(gl, program, ['u_view', 'u_turn', 'u_ink', 'u_point', 'u_form'])
  const controller = new AbortController()
  const options = {signal: controller.signal}
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover: hover)')
  const cards = Array.from(host.querySelectorAll<HTMLElement>('[data-product]')).map(link => {
    const canvas = link.querySelector('canvas')!
    const tint = parseInt(getComputedStyle(link).getPropertyValue('--ink').trim().slice(1), 16)
    return {
      link,
      canvas,
      tint,
      form: link.dataset.product as Sculpture,
      buffer: null as WebGLBuffer | null,
      count: 0,
    }
  })
  type Card = (typeof cards)[number]
  let active: Card | undefined
  let frame = 0
  let x = 0,
    y = 0,
    turnX = 0,
    turnY = 0,
    strength = 0
  const render = (card: Card, live = false) => {
    const {canvas, tint} = card
    if (!card.buffer) {
      const data = sculpture(card.form)
      card.buffer = gl.createBuffer()
      card.count = data.length / 7
      gl.bindBuffer(gl.ARRAY_BUFFER, card.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    } else gl.bindBuffer(gl.ARRAY_BUFFER, card.buffer)
    if (surface.width !== canvas.width || surface.height !== canvas.height) {
      surface.width = canvas.width
      surface.height = canvas.height
      gl.viewport(0, 0, surface.width, surface.height)
    }
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 28, 0)
    gl.vertexAttribPointer(style, 4, gl.FLOAT, false, 28, 12)
    gl.uniform3f(u.u_ink, (tint >> 16) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255)
    gl.uniform3f(u.u_view, canvas.height / canvas.width, 1, canvas.height / 2)
    gl.uniform3f(u.u_turn, live ? turnX : 0, live ? turnY : 0, live ? strength : 0)
    gl.uniform1i(u.u_form, forms[card.form])
    gl.uniform2f(u.u_point, x, y)
    gl.drawArrays(gl.POINTS, 0, card.count)
    canvas.getContext('2d', {alpha: false})?.drawImage(surface, 0, 0)
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    if (active?.buffer) render(active)
    active = undefined
    turnX = turnY = strength = 0
  }

  let goal = 0
  const draw = () => {
    frame = 0
    if (!active) return
    const dx = x * 0.22 * goal - turnX
    const dy = y * 0.28 * goal - turnY
    turnX += dx * 0.14
    turnY += dy * 0.14
    strength += (goal - strength) * 0.14
    render(active, true)
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(strength - goal) > 0.002)
      frame = requestAnimationFrame(draw)
    else if (!goal) stop()
  }
  const move = (card: Card, event?: PointerEvent) => {
    if (motion.matches || host.dataset.view !== 'gallery' || !card.buffer) return
    if (active !== card) stop()
    active = card
    const rect = card.canvas.getBoundingClientRect()
    x = event ? (2 * event.clientX - 2 * rect.left - rect.width) / rect.height : 0.72
    y = event ? Math.max(-1, 1 - (2 * (event.clientY - rect.top)) / rect.height) : 0.44
    goal = 1
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const leave = (card: Card) => {
    if (active !== card) return
    goal = 0
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const size = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
      if (!contentRect.width) continue
      const card = cards.find(c => c.canvas === target)!
      const width = Math.min(1080, Math.round(contentRect.width * ratio()))
      if (card.buffer && card.canvas.width === width) continue
      card.canvas.width = width
      card.canvas.height = Math.round((width * contentRect.height) / contentRect.width)
      render(card)
      if (card.link.matches(':focus-visible') || (hover.matches && card.link.matches(':hover')))
        move(card)
    }
  })
  const viewport = new IntersectionObserver(
    entries => {
      for (const {target, isIntersecting} of entries) {
        const card = cards.find(c => c.link === target)!
        if (isIntersecting) size.observe(card.canvas)
        else {
          size.unobserve(card.canvas)
          if (active === card) stop()
          if (card.buffer) gl.deleteBuffer(card.buffer)
          card.buffer = null
        }
      }
    },
    {rootMargin: '120px'},
  )
  for (const card of cards) {
    viewport.observe(card.link)
    // Touch browsers capture the pointer on the canvas until up or cancel.
    // Only claim a horizontal swipe. A normal tap still follows the link.
    let start: PointerEvent | undefined
    let swiped = false
    card.link.addEventListener(
      'pointerdown',
      e => {
        if (!e.isPrimary) return
        swiped = false
        start = e.pointerType === 'touch' && e.target === card.canvas ? e : undefined
      },
      options,
    )
    card.link.addEventListener(
      'pointermove',
      e => {
        if (e.pointerType === 'touch') {
          if (motion.matches || start?.pointerId !== e.pointerId) return
          const dx = Math.abs(e.clientX - start.clientX)
          if (!swiped && (dx < 8 || dx < Math.abs(e.clientY - start.clientY))) return
          swiped = true
        }
        move(card, e)
      },
      options,
    )
    card.link.addEventListener(
      'pointerleave',
      () => {
        start = undefined
        leave(card)
      },
      options,
    )
    card.link.addEventListener(
      'click',
      e => {
        if (swiped && e.detail) e.preventDefault()
      },
      options,
    )
    card.link.addEventListener(
      'focus',
      () => {
        if (card.link.matches(':focus-visible')) move(card)
      },
      options,
    )
    card.link.addEventListener('blur', () => leave(card), options)
  }
  views.hidden = false
  const buttons = views.querySelectorAll('button')
  for (const button of buttons) {
    button.addEventListener(
      'click',
      () => {
        stop()
        host.dataset.view = button.dataset.mode
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === button))
      },
      options,
    )
  }
  const dispose = () => {
    controller.abort()
    cancelAnimationFrame(frame)
    viewport.disconnect()
    size.disconnect()
    for (const card of cards) gl.deleteBuffer(card.buffer)
    gl.deleteTexture(atlas)
    gl.deleteProgram(program)
    views.hidden = true
    host.removeAttribute('data-view')
  }
  motion.addEventListener('change', stop, options)
  surface.addEventListener('webglcontextlost', dispose, options)
  return dispose
}
