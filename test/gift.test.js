import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { Group, OrthographicCamera, Raycaster, Vector2 } from 'three'
import { ornamentsData } from '../src/config/ornamentsData.js'
import { isDoubleTap, createInteraction } from '../src/scene/interaction.js'
import { createOrnaments } from '../src/scene/createOrnaments.js'
import { growTree, TIERS } from '../src/scene/createTree.js'
import { createSnow } from '../src/scene/createSnow.js'
import { rgb } from '../src/ui/ColorPaletteDock.js'

test('20 уникальных шариков и локальные медиа', () => {
  assert.equal(ornamentsData.length, 20)
  assert.equal(new Set(ornamentsData.map(item => item.id)).size, 20)
  for (const item of ornamentsData) {
    assert.ok(item.title && item.text)
    assert.match(item.color, /^#[\da-f]{6}$/i)
    if (!item.media) continue
    const { type, src } = item.media
    assert.ok(['image', 'video'].includes(type))
    const name = src.split('/').pop()
    assert.equal(src, './media/' + name)
    const source = new URL('../public/media/', import.meta.url)
    const output = new URL('../dist/media/', import.meta.url)
    assert.ok(readdirSync(source).includes(name), src)
    if (existsSync(new URL('../dist/', import.meta.url))) {
      assert.ok(readdirSync(output).includes(name), src)
      assert.ok(readFileSync(new URL(name, source)).equals(readFileSync(new URL(name, output))))
    }
  }
})

test('Ярусы, свет, снег и непрерывная геометрия', () => {
  const { lines, flow, mist, lights, curves } = growTree()
  assert.equal(TIERS, 12)
  assert.ok(curves >= 4500 && curves <= 7000)
  assert.equal(lines.length, flow.length)
  assert.ok(lines.every(Number.isFinite))
  assert.equal(mist.length / 3, 3060)
  assert.equal(lights.length / 3, 420)
  assert.equal(createSnow({}).geometry.attributes.position.count, 1600)
})

test('Пределы двойного нажатия включают 350 мс и 28 пикселей', () => {
  const tap = { time: 500, ball: {}, x: 40, y: 90 }
  assert.ok(isDoubleTap(tap, { ...tap, time: 850, x: 68 }))
  assert.ok(!isDoubleTap(tap, { ...tap, time: 851 }))
  assert.ok(!isDoubleTap(tap, { ...tap, x: 69 }))
  assert.ok(!isDoubleTap(tap, { ...tap, ball: {} }))
  assert.ok(!isDoubleTap(null, tap))
})

function setup() {
  const camera = new OrthographicCamera(-4, 4, 11, 0, .1, 70)
  camera.position.z = 30
  camera.updateMatrixWorld()
  const display = new Group()
  display.rotation.x = .083
  const { balls, group, update } = createOrnaments(ornamentsData, new Set(), {})
  display.add(group)
  update(0)
  return { camera, balls, group, update }
}

test('При полном обороте все 20 шариков доступны лучу и видимые сферы не пересекаются', () => {
  const { balls, group, camera, update } = setup()
  const ray = new Raycaster()
  const reachable = new Set()
  for (let a = 0; a < 360; a++) {
    group.rotation.y = Math.PI * a / 180
    update(a / 60)
    const visible = balls.filter(b => b.visibility > .22)
    for (let i = 0; i < visible.length; i++) {
      const b = visible[i]
      assert.equal(b.hitbox.visible, false)
      assert.equal(b.hitbox.scale.x, 1.7 * b.radius)
      for (const other of visible.slice(i + 1)) {
        const dist = Math.hypot(b.world.x - other.world.x, b.world.y - other.world.y)
        assert.ok(dist > (b.radius + other.radius) * 1.02)
      }
      if (b.visibility < .95 || reachable.has(b.item.id)) continue
      const p = b.world.clone().project(camera)
      ray.setFromCamera(new Vector2(p.x, p.y), camera)
      const [nearest] = ray.intersectObjects(visible.map(x => x.hitbox))
      if (nearest?.object === b.hitbox) reachable.add(b.item.id)
    }
  }
  assert.equal(reachable.size, 20)
})

test('Свайп отменяет тап, вертикальный жест не наклоняет ёлку, инерция затухает', () => {
  const { balls, camera, group } = setup()
  const events = {}
  const canvas = {
    clientWidth: 400, style: {}, setPointerCapture() {},
    addEventListener: (name, fn) => { events[name] = fn },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 550 }),
  }
  let taps = 0, opened = 0
  const { update, clear } = createInteraction({
    canvas, camera, balls, treeGroup: group, blocked: () => false,
    onTap: () => taps++, onOpen: () => opened++, onSwipe() {},
  })
  const p = balls[0].world.clone().project(camera)
  function send(type, t, dx = 0, dy = 0) {
    events['pointer' + type]({
      button: 0, clientX: 200 * (p.x + 1) + dx, clientY: 275 * (1 - p.y) + dy,
      pointerId: 1, isPrimary: true, timeStamp: t,
    })
  }
  send('down', 0)
  send('up', 40)
  send('down', 70)
  send('move', 80, 0, 15)
  send('up', 110)
  send('down', 140)
  send('up', 200)
  assert.equal(group.rotation.x, 0)
  assert.equal(group.rotation.y, 0)
  assert.equal(taps, 2)
  assert.equal(opened, 0)
  send('down', 260)
  send('up', 299)
  assert.equal(opened, 1)
  send('down', 400)
  send('move', 421, 32)
  send('up', 444, 48)
  assert.ok(group.rotation.y > 0)
  const first = group.rotation.y
  update(.1)
  const second = group.rotation.y
  update(.1)
  assert.ok(second > first && group.rotation.y - second < second - first)
  clear()
  const before = group.rotation.y
  update(3.5)
  assert.equal(group.rotation.y, before)
  update(.5)
  assert.ok(group.rotation.y > before)
})

test('Непрерывный круг оттенков и нулевая насыщенность', () => {
  assert.deepEqual(rgb(0, 1), rgb(360, 1))
  assert.deepEqual(rgb(120, 1), [0, 1, 0])
  assert.deepEqual(rgb(273, 0), [1, 1, 1])
})
