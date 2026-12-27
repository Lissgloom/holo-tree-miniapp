import {
  Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { glowTexture } from './shared.js'

export function createRenderer(canvas, context) {
  const renderer = new WebGLRenderer({
    canvas, context, antialias: true, powerPreference: 'high-performance',
  })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 70)
  camera.position.z = 30
  const light = {
    uTime: { value: 0 },
    uWave: { value: -5 },
    uSky: { value: new Vector3() },
    uDpr: { value: 1 },
    uScale: { value: 1 }, // физические пиксели на единицу 3D-сцены
    uStretch: { value: 1 },
    uView: { value: new Vector2() },
    uCenter: { value: 0 },
    uColor: { value: new Vector3() },
    uVal: { value: 1 },
    uGlow: { value: glowTexture() },
  }

  // Ореол вокруг кроны и отражённый снегом свет у основания. Один проход.
  const background = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: light, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = vec4(vPos, 0., 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uView;
      uniform float uCenter, uVal, uStretch;
      uniform vec3 uColor, uSky;
      varying vec2 vPos;
      void main() {
        vec2 p = vPos * .5 * uView + vec2(0., uCenter);
        vec2 crown = (p - vec2(0., 4.4 * uStretch)) / vec2(4.5, 7.2 * uStretch);
        float fog = exp(-dot(crown, crown));
        vec2 floorPos = (p - vec2(0., .24)) / vec2(2.6, .26);
        float floorGlow = exp(-dot(floorPos, floorPos));
        vec3 ambient = vec3(.008, .012, .032) * (1. - .47 * dot(vPos,vPos));
        vec3 tint = mix(uColor, uSky, .37);
        ambient += uSky * (.033 + .045 * fog);
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.0671,.00584))));
        gl_FragColor = vec4(ambient + tint * (.046 * fog + .065 * floorGlow) * uVal
          + (grain - .5) / 255., 1.);
      }`,
  }))
  background.frustumCulled = false
  background.renderOrder = -10
  scene.add(background)
  let width, height, top, bottom, scale
  let frameCount = 0, elapsed = 0
  let dprLimit = 2

  function resize(w, h) {
    const ratio = Math.min(window.devicePixelRatio || 1, dprLimit)
    if (width === w && height === h && ratio === light.uDpr.value) return
    width = w
    height = h
    light.uDpr.value = ratio
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    frame(top ?? 0, bottom ?? h)
  }

  function frame(y1, y2) {
    top = y1
    bottom = y2
    scale = Math.min(width / 7.95, Math.max(50, bottom - top) / 11.38)
    const stretch = Math.min(1.23, Math.max(1, (bottom - top) / (11.38 * scale)))
    light.uStretch.value = stretch
    const center = 5.51 * stretch + ((top + bottom) / 2 - height / 2) / scale
    light.uScale.value = scale * light.uDpr.value
    light.uView.value.set(width / scale, height / scale)
    light.uCenter.value = center
    camera.right = width / (2 * scale)
    camera.left = -camera.right
    camera.top = center + height / (2 * scale)
    camera.bottom = center - height / (2 * scale)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  // Не меняем размеры буфера при движении панели. Снижаем DPR только при
  // устойчивом падении частоты кадров, игнорируя время в фоновой вкладке.
  function sample(delta) {
    if (delta <= 0 || light.uDpr.value <= 1) return
    elapsed += delta
    frameCount++
    if (elapsed < 2) return
    const fps = frameCount / elapsed
    frameCount = elapsed = 0
    if (fps >= 48) return
    dprLimit = fps < 28 ? 1.25 : 1.5
    if (light.uDpr.value <= dprLimit) dprLimit = 1
    resize(width, height)
  }

  return { renderer, scene, camera, light, resize, frame, sample }
}
