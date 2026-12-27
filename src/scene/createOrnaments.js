import {
  Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedBufferGeometry, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry,
  ShaderMaterial, SphereGeometry, Vector3, WireframeGeometry,
} from 'three'
import { additive, clamp } from './shared.js'

// Высота, расстояние до ствола и азимут. Смещаем соседние венцы и подвесы
// по вертикали, чтобы при вращении оставались окна между шариками.
const placements = [
  [1.40, 2.99, -33], [1.55, 2.91, 37], [1.18, 2.92, 111],
  [1.53, 2.9, 179], [1.32, 2.93, -109],
  [2.68, 2.47, 71], [2.49, 2.73, 162], [2.75, 2.44, -74], [2.43, 2.74, 5],
  [3.71, 2.27, -34], [3.91, 2.2, 44], [4.10, 2.14, 130], [3.91, 2.21, -131],
  [4.96, 1.85, -66], [5.02, 1.86, 26], [5.48, 1.74, 156],
  [6.13, 1.49, -27], [7.04, 1.16, -172],
  [7.31, 1.02, 40], [8.44, .67, -49],
]

function smooth(min, max, x) {
  const a = clamp((x - min) / (max - min), 0, 1)
  return a * a * (3 - 2 * a)
}

export function createOrnaments(data, opened, uniforms) {
  const group = new Group()
  const globe = new SphereGeometry(1, 16, 12)
  const clear = new MeshBasicMaterial({ visible: false })
  const centers = [], colors = []
  const balls = data.map((item, i) => {
    const [y, distance, degrees] = placements[i]
    const a = degrees * Math.PI / 180
    const radius = .407 - .018 * y + .017 * Math.cos(i * 2.4)
    const hitbox = new Mesh(globe, clear)
    hitbox.position.set(Math.sin(a) * distance, y, Math.cos(a) * distance)
    hitbox.scale.setScalar(radius * 1.7)
    hitbox.visible = false
    hitbox.userData.index = i
    group.add(hitbox)
    centers.push(...hitbox.position.toArray())
    colors.push(...new Color(item.color).convertLinearToSRGB().toArray())
    return {
      item, hitbox, index: i, radius, distance, world: new Vector3(),
      tapAt: -Infinity, visibility: 0,
    }
  })

  // Два вызова отрисовки на все шары. Состояние общее у сетки и подложки.
  const center = new InstancedBufferAttribute(new Float32Array(centers), 3)
  const tint = new InstancedBufferAttribute(new Float32Array(colors), 3)
  const state = new InstancedBufferAttribute(new Float32Array(balls.length * 4), 4)
  state.setUsage(DynamicDrawUsage)
  function instances(base) {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', base.getAttribute('position'))
    if (base.index) g.index = base.index
    g.setAttribute('center', center)
    g.setAttribute('tint', tint)
    g.setAttribute('state', state)
    g.instanceCount = balls.length
    return g
  }
  const shared = /* glsl */ `
    uniform float uTime;
    attribute vec3 center, tint;
    attribute vec4 state;
    varying vec3 vColor;
    varying vec4 vState;
  `
  const glass = new Mesh(instances(new PlaneGeometry(2, 2)), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: /* glsl */ `
      ${shared}
      varying vec2 vPos;
      void main() {
        vColor = tint;
        vState = state;
        vPos = position.xy * 2.58;
        vec4 pos = modelViewMatrix * vec4(center, 1.);
        pos.xy += vPos * state.x;
        gl_Position = projectionMatrix * pos;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uScale;
      varying vec3 vColor;
      varying vec4 vState;
      varying vec2 vPos;
      void main() {
        float r = length(vPos);
        if (vState.y < .002 || r > 2.56) discard;
        float px = 1. / (uScale * vState.x);
        float inside = 1. - smoothstep(1. - px, 1. + .2 * px, r);
        float glow = exp(-2.9 * max(0.,r - 1.)) * (1. - smoothstep(2., 2.52, r));
        vec3 color = vColor * (1. + .22 * vState.z);
        vec3 shell = color * (.24 + .44 * r*r + .40 * exp(-6.*r*r) - .14 * vPos.y);
        float border = 1. - smoothstep(.0, px * 1.5, abs(r - .975));
        vec3 rgb = mix(color, shell, inside);
        rgb += (.32 + color * .75) * border;
        float alpha = mix(.42 * glow, .94, inside);
        float ring = 1. - smoothstep(.0, px * 1.14, abs(r - 1.23));
        rgb += vState.z * (vec3(.34) + color) * ring;
        alpha += vState.z * ring * .85;
        float glint = length(vPos - vec2(-.27, .33));
        rgb += (.52 + .5 * vState.z) * exp(-26. * glint * glint) + .9 * exp(-100. * glint * glint);
        if (vState.w > .5) {
          float a = uTime * .85 + vColor.g * 6.;
          vec2 q = abs(vPos - vec2(cos(a),sin(a)) * 1.23);
          float gleam = exp(-4. * length(q) - 15. * min(q.x, q.y));
          rgb = mix(rgb, vec3(1.,.87,.40), .33 * glow * (1. - inside));
          rgb += vec3(1.,.83,.37) * gleam * 3.;
          alpha += 2. * gleam;
        }
        gl_FragColor = vec4(rgb, clamp(alpha, 0., 1.) * vState.y);
      }`,
  }))
  const net = new WireframeGeometry(new IcosahedronGeometry(1, 1))
  const mesh = new LineSegments(instances(net), additive(uniforms,
    /* glsl */ `
      ${shared}
      uniform float uScale;
      varying float vPower;
      void main() {
        float t = uTime * .31 + center.y * 2. + center.x;
        vec3 p = position;
        p.xz = mat2(cos(t),sin(t),-sin(t),cos(t)) * p.xz;
        p.xy = mat2(.91,.415,-.415,.91) * p.xy;
        vec4 pos = modelViewMatrix * vec4(center, 1.);
        pos.xyz += p * state.x;
        vColor = mix(tint, vec3(1.), .52 + .34 * state.z);
        vPower = mix(.20, .94, smoothstep(-.24, .32, p.z))
          * clamp(uScale / 60., .72, 1.53) * (.97 + .12 * sin(t * 4.));
        vState = state;
        gl_Position = projectionMatrix * pos;
      }`,
    /* glsl */ `
      varying vec3 vColor;
      varying vec4 vState;
      varying float vPower;
      void main() {
        gl_FragColor = vec4(vColor * vPower * (1. + vState.z * .7), vState.y);
      }`,
  ))
  glass.frustumCulled = mesh.frustumCulled = false
  glass.renderOrder = 6
  mesh.renderOrder = 7
  group.add(glass, mesh)

  function update(time, hover) {
    group.updateWorldMatrix(true, true)
    for (const ball of balls) {
      ball.world.setFromMatrixPosition(ball.hitbox.matrixWorld)
      const depth = (ball.world.z - group.matrixWorld.elements[6] * ball.hitbox.position.y) / ball.distance
      ball.visibility = smooth(-.52, .13, depth)
    }
    // За спиной ближнего шара плавно скрываем дальний, включая его зону касания.
    for (const ball of balls) {
      for (const front of balls) {
        if (front.world.z <= ball.world.z || front.visibility <= 0 || Math.abs(front.world.y - ball.world.y) > 1.25) continue
        const sep = Math.hypot(front.world.x - ball.world.x, front.world.y - ball.world.y)
        ball.visibility *= smooth(1.03, 1.37, sep / (front.radius + ball.radius))
      }
      const u = clamp((time - ball.tapAt) / .35, 0, 1)
      const pulse = Math.sin(Math.PI * u) * (1 - u) * 1.73
      const size = ball.radius * (1 + .02 * Math.sin(time * 1.4 + ball.index) + .22 * pulse)
      state.setXYZW(ball.index, size, ball.visibility, Math.max(pulse, hover === ball ? .68 : 0), +opened.has(ball.item.id))
    }
    state.needsUpdate = true
  }
  return { group, balls, update }
}
