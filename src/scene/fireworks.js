import { Points, Vector3 } from 'three'
import { additive, geometry, gleamGLSL, TAU } from './shared.js'

export function createFireworks(scene, light) {
  const bursts = []
  function burst(position, color, count = 21, delay = 0, finale = false) {
    const paths = [], props = []
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU
      const z = Math.random() * 1.8 - .9
      const speed = (1 - z * z) ** .5 * (.55 + Math.random() * .6)
      paths.push(speed * Math.cos(angle), speed * Math.sin(angle), z)
      props.push(.6 + .8 * Math.random(), Math.random())
    }
    const start = light.uTime.value + delay
    const duration = finale ? 1.62 : .7
    const particles = new Points(geometry(paths, { prop: [props, 2] }), additive({
      ...light, start: { value: start }, duration: { value: duration },
      color: { value: new Vector3(...color.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)) },
    }, /* glsl */ `
      uniform float start, uTime, duration, uScale;
      attribute vec2 prop;
      varying float vPower;
      void main() {
        float t = clamp((uTime - start) / duration, 0., 1.);
        vec3 p = position * (.19 + duration * 1.5 * (1. - pow(1. - t, 3.)));
        p.y -= .79 * t * t * duration;
        vPower = step(start, uTime) * (1. - t*t) * (1.4 + .67 * sin(t * 26. + prop.y * 14.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = uScale * prop.x * (.33 - t * .23);
      }`, /* glsl */ `
      uniform vec3 color;
      varying float vPower;
      ${gleamGLSL}
      void main() {
        gl_FragColor = vec4((color + .22) * gleam(gl_PointCoord * 2. - 1.) * vPower, 1.);
      }`))
    particles.position.copy(position)
    particles.frustumCulled = false
    particles.renderOrder = 10
    scene.add(particles)
    bursts.push({ particles, end: start + duration })
  }
  function celebrate() {
    const colors = ['#ffba39', '#ff3f99', '#7cdfff', '#ffe991', '#b388ff']
    for (let i = 0; i < 10; i++) {
      const x = (i % 2 ? 1 : -1) * (.55 + Math.random() * 2.3)
      burst(new Vector3(x, (1.6 + Math.random() * 7.7) * light.uStretch.value, 4), colors[i % colors.length], 62, i * .23, true)
    }
  }
  function update(t) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const { end, particles } = bursts[i]
      if (t < end) continue
      scene.remove(particles)
      particles.material.dispose()
      particles.geometry.dispose()
      bursts.splice(i, 1)
    }
  }
  return { burst, celebrate, update }
}
