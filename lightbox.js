import * as T from './lib/three.module.min.js'

// The selected <img> stays in the document and owns layout, semantics and the final frame.
let interrupt = null

const vertexShader = `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`

// A narrow, rounded acrylic lip. Refraction dies away before it reaches the text.
const fragmentShader = `
  uniform sampler2D photo;
  uniform float side, pulse, turn;
  varying vec2 st;
  void main() {
    float distanceToLip = side > 0. ? 1. - st.x : st.x;
    float bevel = 1. - smoothstep(0., .048, distanceToLip);
    float lens = pulse * bevel * bevel;
    vec2 offset = vec2(-side * .014, (st.y - .5) * .009) * lens;
    vec2 coord = st + offset;
    vec3 ink = texture2D(photo, coord).rgb;
    if (lens > .001) {
      ink.r = texture2D(photo, coord + .10 * offset).r;
      ink.b = texture2D(photo, coord - .12 * offset).b;
    }
    float sweep = distanceToLip - .09 * (st.y - .5) - (.28 - .39 * turn);
    float glint = exp(-abs(sweep) * 24.) + .55 * exp(-abs(sweep) * 160.);
    vec3 light = vec3(.88, .95, 1.);
    ink *= 1. - .22 * turn - .18 * lens;
    ink += light * (.11 * pulse * glint + .28 * lens);
    gl_FragColor = vec4(ink, 1.);
    #include <colorspace_fragment>
  }
`

export function changeCover(fromImage, toImage) {
  // Fast navigation lands immediately on the newest original, without replaying old frames.
  if (interrupt) { interrupt(); return }
  if (!fromImage || !toImage || fromImage === toImage || toImage.hidden || document.hidden) return
  const host = toImage.parentElement
  const dialog = toImage.closest('dialog')
  if (!dialog?.open || !host || host !== fromImage.parentElement || !toImage.isConnected) return
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches || ![fromImage, toImage].every(img => img.complete && img.naturalWidth > 0)) return

  const rect = toImage.getBoundingClientRect()
  const aspect = toImage.naturalWidth / toImage.naturalHeight
  const w = Math.min(rect.width, rect.height * aspect)
  const h = w / aspect
  if (!(w > 1 && h > 1)) return
  const canvas = document.createElement('canvas')
  const disposables = []
  const keep = resource => { disposables.push(resource); return resource }
  const listeners = new AbortController()
  let renderer, gl, frame, positioned = false, stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    interrupt = null
    listeners.abort()
    if (frame) cancelAnimationFrame(frame)
    canvas.remove()
    if (positioned) host.style.removeProperty('position')
    for (const resource of disposables) resource.dispose()
    renderer?.dispose()
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }

  try {
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' })
    if (!gl) return
    renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1, 1280 / h))
    renderer.setSize(w, h, false)
    renderer.setClearColor(getComputedStyle(dialog).backgroundColor)
    let failed = false
    renderer.debug.onShaderError = () => { failed = true }
    const bounds = host.getBoundingClientRect()
    const previousPosition = host.style.position
    if (!previousPosition && getComputedStyle(host).position === 'static') {
      host.style.position = 'relative'
      positioned = true
    }
    canvas.setAttribute('aria-hidden', 'true')
    Object.assign(canvas.style, {
      position: 'absolute', pointerEvents: 'none', display: 'block',
      top: (rect.top - bounds.top + (rect.height - h) / 2) + 'px',
      left: (rect.left - bounds.left + (rect.width - w) / 2) + 'px',
      width: w + 'px', height: h + 'px'
    })

    const imgs = Array.from(host.querySelectorAll('img'))
    const direction = (imgs.indexOf(toImage) - imgs.indexOf(fromImage) + imgs.length) % imgs.length === 1 ? 1 : -1
    const scene = new T.Scene()
    const depth = 3.5
    const camera = new T.PerspectiveCamera(2 * Math.atan(.5 / (aspect * depth)) * 180 / Math.PI, aspect, .1, 8)
    camera.position.z = depth
    const hinge = new T.Group()
    scene.add(hinge)
    const plane = keep(new T.PlaneGeometry(1, 1 / aspect))
    const pulse = { value: 0 }
    const faces = [fromImage, toImage].map((image, index) => {
      const photo = keep(new T.Texture(image))
      photo.colorSpace = T.SRGBColorSpace
      photo.needsUpdate = true
      const uniforms = {
        photo: { value: photo }, pulse,
        side: { value: index ? -direction : direction }, turn: { value: 0 }
      }
      const material = keep(new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
      const page = new T.Mesh(plane, material)
      if (index) {
        page.position.x = direction * .5
        page.rotation.y = direction * Math.PI / 2
      } else page.position.z = .5
      hinge.add(page)
      return uniforms
    })

    const edge = new T.Mesh(keep(new T.CylinderGeometry(.004, .004, 1 / aspect, 16)),
      keep(new T.MeshPhongMaterial({ color: 0xa4b1bf, specular: 0xffffff, shininess: 85 })))
    edge.position.set(.5 * direction, 0, .5)
    hinge.add(edge)
    const key = new T.DirectionalLight(0xedfaff, 2.9)
    key.position.set(-direction, 2, 3)
    scene.add(key, new T.AmbientLight(0x9ea9c4, .85))
    const options = { signal: listeners.signal }
    dialog.addEventListener('close', stop, options)
    canvas.addEventListener('webglcontextlost', stop, options)
    window.addEventListener('resize', stop, options)
    window.addEventListener('pagehide', stop, options)
    document.addEventListener('visibilitychange', stop, options)
    motion.addEventListener('change', stop, options)
    interrupt = stop

    const draw = t => {
      const progress = t * (.35 + t * (2.3 - 1.65 * t))
      pulse.value = Math.sin(progress * Math.PI)
      hinge.rotation.y = -direction * Math.PI * .5 * progress
      // Back the hinge away by its exact outward excursion so the near edge stays in frame.
      hinge.position.z = -.5 * (Math.cos(hinge.rotation.y) + Math.abs(Math.sin(hinge.rotation.y)))
      edge.scale.x = edge.scale.z = Math.max(.001, pulse.value)
      faces[0].turn.value = progress
      faces[1].turn.value = 1 - progress
      renderer.render(scene, camera)
    }
    draw(0)
    if (failed || gl.isContextLost()) return stop()
    host.append(canvas)
    const start = performance.now()
    const tick = time => {
      const t = Math.max(0, (time - start) / 590)
      if (stopped || !dialog.open || document.hidden || toImage.hidden || !toImage.isConnected ||
          motion.matches || t >= 1 || gl.isContextLost()) return stop()
      try { draw(t) } catch { return stop() }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  } catch {
    stop()
  }
}
