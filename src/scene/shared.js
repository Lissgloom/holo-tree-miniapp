import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Float32BufferAttribute,
  LinearFilter, ShaderMaterial,
} from 'three'

export const TAU = Math.PI * 2
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const mix = (a, b, t) => a + (b - a) * t

// Фиксированное зерно даёт одну и ту же ёлку при каждом открытии подарка.
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function geometry(positions, attributes = {}) {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  for (const [name, [values, size]] of Object.entries(attributes)) {
    g.setAttribute(name, new Float32BufferAttribute(values, size))
  }
  return g
}

export function additive(uniforms, vertexShader, fragmentShader) {
  return new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
  })
}

export function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  const glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (let i = 0; i <= 32; i++) {
    const r = i / 32
    glow.addColorStop(r, `rgba(255,255,255,${Math.exp(-6 * r * r) * (1 - r * r)})`)
  }
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 96, 96)
  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  return texture
}

// Общая форма блика для звезды, росы и ярких снежинок.
export const gleamGLSL = /* glsl */ `
  float gleam(vec2 p) {
    vec2 q = abs(p);
    float d = length(p);
    float spikes = exp(-42. * min(q.x, q.y) - 3.6 * d);
    return (1.25 * exp(-68. * d * d) + .85 * spikes + .28 * exp(-7. * d * d))
      * (1. - smoothstep(.75, 1., d));
  }
`
