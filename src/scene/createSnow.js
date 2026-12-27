import { Points } from 'three'
import { additive, geometry, gleamGLSL, randomStream } from './shared.js'

export function createSnow(uniforms) {
  const random = randomStream(537)
  const positions = [], flakes = []
  for (let i = 0; i < 1600; i++) {
    positions.push(random() - .5, random(), random() * 32 - 20)
    flakes.push(random(), random(), random(), random())
  }
  const snow = new Points(geometry(positions, { flake: [flakes, 4] }), additive(uniforms,
    /* glsl */ `
      attribute vec4 flake;
      uniform float uTime, uDpr, uCenter;
      uniform vec2 uView;
      varying vec3 vLight;
      varying float vBokeh;
      void main() {
        float depth = (position.z + 20.) / 32.;
        vec3 p = position;
        float seed = flake.x * 6.283;
        p.x = p.x * (uView.x + 1.) + (.06 + .28 * depth) * sin(uTime * .39 + seed);
        float span = uView.y + 1.;
        float speed = (.15 + .36 * flake.z) * (.4 + depth);
        p.y = uCenter + mod(p.y * span - uTime * speed, span) - span * .5;
        float near = depth * depth * depth;
        float glint = step(.967, flake.w) * step(.35, depth);
        float shine = .63 + .37 * sin(uTime * (1. + flake.z) + 77. * flake.y);
        float bright = (.16 + .78 * flake.w * flake.w) * (.43 + .57 * depth);
        vLight = vec3(bright * (.6 + .4 * shine), glint * shine, flake.x);
        float size = 1.4 + flake.y * 1.5 + near * (1. + 5. * flake.y);
        gl_PointSize = (size + glint * (4. + 10. * flake.x)) * uDpr;
        vBokeh = step(depth, .09) * step(.58, flake.w);
        if (vBokeh > 0.) {
          gl_PointSize = uDpr * (10. + 32. * flake.x);
          vLight = vec3(.025 + .045 * shine, 0., flake.y);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    /* glsl */ `
      varying vec3 vLight;
      varying float vBokeh;
      uniform vec3 uSky;
      ${gleamGLSL}
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r2 = dot(p,p);
        float l = exp(-6. * r2) + .1 * exp(-2. * r2);
        if (vLight.y > 0.) l = gleam(p) * (.6 + vLight.y);
        vec3 c = mix(vec3(.57,.73,1.), vec3(1.,.97,1.), vLight.z);
        if (vBokeh > 0.) {
          l = 1. - smoothstep(.03, .91, r2);
          c = mix(uSky, c, .36);
        }
        gl_FragColor = vec4(c, l * vLight.x);
      }`,
  ))
  snow.frustumCulled = false
  snow.renderOrder = 0
  return snow
}
