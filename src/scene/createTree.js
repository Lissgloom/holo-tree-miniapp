import { Group, LineSegments, Points } from 'three'
import { additive, geometry, gleamGLSL, mix, randomStream, TAU } from './shared.js'

export const TIERS = 12
export const tierRadius = t => .09 + 3.24 * Math.pow(1 - .948 * t, .93)

// Сначала строим оси еловых лап, затем их парные боковые побеги и тонкие иглы.
// Промежуточные координаты заданы в локальном базисе каждой ветви.
export function growTree() {
  const rng = randomStream(2863)
  const rand = (min, max) => mix(min, max, rng())
  const lines = [], flow = [], mist = [], haze = [], lights = [], sparkle = []
  const samples = []
  let curves = 0
  for (let level = 0; level < TIERS; level++) {
    const t = level / (TIERS - 1)
    const radius = tierRadius(t)
    const count = Math.round(19 - 8 * t)
    const height = 2.03 + 7.85 * t
    const phase = level * 2.4
    for (let j = 0; j < count; j++) {
      const a = phase + TAU * (j + rand(-.23, .23)) / count
      const ca = Math.cos(a), sa = Math.sin(a)
      const len = radius * rand(.80, 1.09)
      const y = height + rand(-.175, .175)
      const twist = rand(-.21, .21)
      const fall = (.54 + .65 * (1 - t)) * rand(.8, 1.13)
      const curl = rand(-.19, .38) - (level === 0 ? .14 : 0) - t * t * .10
      const seed = rand(0, TAU)
      const branchLight = rand(.7, 1.4) * (1 - .59 * t ** 6)
      const size = .35 + len * .23
      function stem(u) {
        const r = u * len
        const offset = r * (twist * u + .034 * Math.sin(7 * u + seed))
        const drop = fall * u * (1.7 - .7 * u) - curl * u ** 4
        return [r, y - drop + .05 * Math.sin(10 * u + seed), offset]
      }

      // Индивидуальная кривизна с несколькими пространственными частотами.
      // Соседние отрезки используют одну и ту же конечную точку.
      function trace(start, end, n, width, opacity, droop = 0) {
        const phi = rand(0, TAU), w = rand(3.8, 8.2)
        let prev, prevEnergy
        curves++
        for (let k = 0; k <= n; k++) {
          const u = k / n
          const center = Math.sin(u * Math.PI)
          const wave = phi + u * w
          const noise = width * center
          const r = mix(start[0], end[0], u) + noise * .33 * Math.sin(2.8 * wave)
          const h = mix(start[1], end[1], u) + noise * (Math.sin(wave) + .21 * Math.sin(wave * 3.6)) - droop * center
          const z = mix(start[2], end[2], u) + noise * (Math.cos(1.18 * wave) + .45 * Math.cos(wave * 3.4))
          const pt = [ca * r - sa * z, h, sa * r + ca * z]
          const energy = [r / radius, opacity * branchLight * (1 - .94 * u ** 3), phi]
          if (prev) {
            lines.push(...prev, ...pt)
            flow.push(...prevEnergy, ...energy)
          }
          prev = pt
          prevEnergy = energy
        }
      }
      for (let k = 0; k < 5; k++) {
        const u = rand(.74, 1.04)
        const end = stem(u)
        end[1] += rand(-.11, .12)
        end[2] += size * rand(-.11, .11)
        trace(stem(rand(0, .21)), end, 16, size * rand(.048, .14), rand(.52, 1.06), fall * .15)
      }
      // По два побега вдоль оси связывают вершину яруса с предыдущим.
      if (level > 0) {
        for (let side = -1; side <= 1; side += 2) {
          const junction = [0, height + .38, 0]
          const tip = stem(.21 + .08 * side)
          tip[2] += side * .07
          trace(junction, tip, 11, .056, .41, .05)
        }
      }
      const pairs = Math.round(8 - 3 * t)
      for (let k = 0; k < pairs; k++) {
        for (const side of [-1, 1]) {
          const u = .09 + .81 * (k + rng() * .84) / pairs
          const start = stem(u)
          const end = stem(u + rand(.12, .28) * (1.25 - u * .44))
          end[2] += side * size * rand(.14, .57) * (1.35 - u * .67)
          end[1] += size * rand(-.31, .19) - (level === 0 ? .08 : 0)
          trace(start, end, 8, size * .062, rand(.62, 1.35), rand(-.04, .045))
          const forks = rng() < .33 ? 2 : 1
          for (let f = 0; f < forks; f++) {
            const along = rand(.13, .74)
            const root = start.map((v, d) => mix(v, end[d], along))
            const tip = [
              root[0] + size * rand(.06, .34),
              root[1] + size * rand(-.20, .13),
              root[2] + size * side * rand(.015, .24),
            ]
            trace(root, tip, 5, size * .043, rand(.34, 1.18))
          }
          if (u > .3) samples.push([ca * end[0] - sa * end[2], end[1], sa * end[0] + ca * end[2]])
        }
      }
      if (level < 2) {
        for (let k = 0; k < 4; k++) {
          const start = stem(rand(.56, .86))
          const tip = [start[0] + rand(.18, .74), Math.max(.18, start[1] - rand(.26, .82)), start[2] + rand(-.33, .33)]
          trace(start, tip, 11, .055, rand(.26, .66), -.08)
        }
      }
      for (let k = 0; k < 17; k++) {
        const u = rng() ** 1.21
        const [r, h, z] = stem(u)
        mist.push(ca * r - sa * z, h + rand(-.2, .2), sa * r + ca * z)
        haze.push(u, rand(.55, 1.54) * (.52 + .65 * (1 - t)), rand(.48, 1.3))
      }
    }
  }

  for (let i = 0; i < 420; i++) {
    const index = Math.floor(rng() * samples.length)
    const [p] = samples.splice(index, 1)
    lights.push(...p)
    sparkle.push(rand(0, TAU), rand(.7, 2.1), rand(.12, .37) * (i % 7 === 0 ? 2.05 : 1), rng())
  }
  return { lines, flow, mist, haze, lights, sparkle, curves }
}

export function createTree(uniforms) {
  const crown = new Group()
  const { lines, flow, mist, haze, lights, sparkle } = growTree()
  const drift = /* glsl */ `
    uniform vec3 uColor;
    uniform float uVal, uTime, uScale, uWave;
    varying vec3 vLight;
    float sweep() {
      float d = position.y + 1.5 - (uTime - uWave) * 10.8;
      return 1. - smoothstep(.05, 1.65, abs(d));
    }
    vec3 wind(vec3 p) {
      float gust = sin(3.2 * p.y + p.x * 1.7 + uTime * 1.18) + .32 * sin(7. * p.z - uTime * 2.);
      p.y += .012 * length(p.xz) * gust;
      return p;
    }
  `
  const fibers = new LineSegments(geometry(lines, { flow: [flow, 3] }), additive(uniforms,
    /* glsl */ `
      attribute vec3 flow;
      ${drift}
      void main() {
        vec4 pos = modelViewMatrix * vec4(wind(position), 1.);
        float r = flow.x;
        float flicker = .94 + .10 * sin(uTime * 1.6 + flow.z + position.x * 3.);
        float depth = smoothstep(-1.8, 1.8, pos.z + 30.);
        float gain = clamp(uScale / 48., .44, 2.6);
        vec3 c = mix(uColor, vec3(.95,.97,1.), (1. - smoothstep(.05,.86,r)) * .69);
        float fade = 1. - .86 * smoothstep(.85, 1.18, r);
        float bright = (.34 + .86 * smoothstep(0., .62, r)) * (.56 + .64 * depth);
        c = mix(c, vec3(1.), .43 * sweep());
        vLight = c * (1. + .85 * sweep()) * uVal * (.123 * gain * fade * bright * flow.y * flicker);
        gl_Position = projectionMatrix * pos;
      }`,
    /* glsl */ `
      varying vec3 vLight;
      void main() { gl_FragColor = vec4(vLight, 1.); }`,
  ))
  fibers.renderOrder = 2
  const fog = new Points(geometry(mist, { haze: [haze, 3] }), additive(uniforms,
    /* glsl */ `
      attribute vec3 haze;
      ${drift}
      void main() {
        float core = 1. - smoothstep(.06, .65, haze.x);
        vec3 c = mix(uColor, vec3(1.), core * smoothstep(1., 3., uVal) * .84);
        float power = (.008 * uVal + .0029 * uVal * uVal) * (1.04 - .33 * core);
        vLight = c * haze.z * power * (1. + .56 * sweep());
        // Вне этого радиуса вклад тумана меньше одного уровня яркости.
        gl_PointSize = .72 * uScale * haze.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wind(position), 1.);
      }`,
    /* glsl */ `
      uniform sampler2D uGlow;
      varying vec3 vLight;
      void main() {
        gl_FragColor = vec4(vLight, texture2D(uGlow, (gl_PointCoord - .5) * .72 + .5).a);
      }`,
  ))
  fog.renderOrder = 1
  const dew = new Points(geometry(lights, { spark: [sparkle, 4] }), additive(uniforms,
    /* glsl */ `
      attribute vec4 spark;
      ${drift}
      void main() {
        float l = .5 + .5 * sin(spark.x + uTime * spark.y);
        vec3 c = vec3(1.,.91,.72);
        if (spark.w < .23) c = vec3(1.,.63,.20);
        else if (spark.w < .39) c = vec3(1.,.49,.73);
        else if (spark.w < .54) c = vec3(.27,1.,.96);
        else if (spark.w < .69) c = vec3(.79,.55,1.);
        vec4 p = modelViewMatrix * vec4(wind(position), 1.);
        vLight = c * (.39 + 1.38 * l*l) * (.51 + .49 * smoothstep(-1., .2, p.z + 30.));
        gl_PointSize = max(5., uScale * spark.z * (.63 + .67 * l));
        gl_Position = projectionMatrix * p;
      }`,
    /* glsl */ `
      varying vec3 vLight;
      ${gleamGLSL}
      void main() {
        float f = gleam(gl_PointCoord * 2. - 1.);
        gl_FragColor = vec4(vLight * f, 1.);
      }`,
  ))
  dew.renderOrder = 3
  crown.add(fog, fibers, dew)
  return crown
}

export function createStar(uniforms) {
  const star = new Group()
  star.position.y = 10.34
  const strands = [], intensity = []
  const point = (i, z, scale = 1) => {
    const a = i * TAU / 10
    const r = (i % 2 ? .239 : .566) * scale
    return [Math.sin(a) * r, Math.cos(a) * r, z]
  }
  function chord(a, b, power) {
    strands.push(...a, ...b)
    intensity.push(power, power)
  }
  for (let i = 0; i < 10; i++) {
    chord(point(i, 0), point(i + 1, 0), 1.55)
    chord(point(i, 0, .89), point(i + 1, 0, .89), .67)
    for (const side of [-1, 1]) {
      const peak = [0, 0, side * .215]
      chord(point(i, 0), peak, .76)
      for (let k = 1; k < 8; k++) {
        const ray = point(i + 1, 0).map((v, j) => mix(v, peak[j], k / 8))
        chord(point(i, 0), ray, .21)
      }
    }
  }
  const wire = new LineSegments(geometry(strands, { intensity: [intensity, 1] }), additive(uniforms,
    /* glsl */ `
      attribute float intensity;
      uniform float uTime, uScale;
      varying float vBrightness;
      void main() {
        vBrightness = intensity * (1. + .16 * sin(2.4 * uTime + position.y * 11.))
          * clamp(uScale / 54., .73, 1.6);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    /* glsl */ `
      varying float vBrightness;
      void main() { gl_FragColor = vec4(vec3(1.,.62,.14) * vBrightness, 1.); }`,
  ))
  wire.renderOrder = 5
  const aureole = new Points(geometry([0,0,0]), additive(uniforms,
    /* glsl */ `
      uniform float uScale, uTime;
      varying float pulse;
      void main() {
        pulse = 1. + .14 * sin(uTime * 2.4);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_PointSize = uScale * 2.72;
      }`,
    /* glsl */ `
      varying float pulse;
      ${gleamGLSL}
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float g = .40 * exp(-4.8 * dot(p,p)) + gleam(p) * 1.3;
        gl_FragColor = vec4(vec3(1.,.60,.12) * pulse * g, 1.);
      }`,
  ))
  aureole.renderOrder = 4
  star.add(aureole, wire)
  return star
}
