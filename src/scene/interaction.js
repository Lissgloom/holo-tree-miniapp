import { Raycaster, Vector2 } from 'three'
import { clamp } from './shared.js'

export function isDoubleTap(previous, next) {
  if (!previous || previous.ball !== next.ball) return false
  const delta = next.time - previous.time
  return delta >= 0 && delta <= 350 && Math.hypot(next.x - previous.x, next.y - previous.y) <= 28
}

export function createInteraction({ canvas, camera, treeGroup, balls, onTap, onOpen, onSwipe, blocked }) {
  const raycaster = new Raycaster()
  const point = new Vector2()
  const targets = balls.map(b => b.hitbox)
  let pointer = null, previous = null, hover = null
  let speed = 0, idle = 0, keyboardIndex = -1

  function hit(event) {
    const rect = canvas.getBoundingClientRect()
    point.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
    raycaster.setFromCamera(point, camera)
    const result = raycaster.intersectObjects(targets, false)
      .find(h => balls[h.object.userData.index].visibility > .22)
    return result ? balls[result.object.userData.index] : null
  }
  function clear() {
    pointer = previous = hover = null
    speed = idle = 0
    canvas.style.cursor = ''
  }
  canvas.addEventListener('pointerdown', e => {
    if (blocked() || e.button !== 0) return
    if (pointer || !e.isPrimary) {
      clear()
      return
    }
    speed = idle = 0
    hover = null
    canvas.setPointerCapture(e.pointerId)
    pointer = {
      id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX,
      time: e.timeStamp, lastTime: e.timeStamp, drag: false,
    }
  })
  function move(e) {
    if (blocked()) return
    if (!pointer) {
      if (e.pointerType === 'mouse') {
        hover = hit(e)
        canvas.style.cursor = hover ? 'pointer' : ''
      }
      return
    }
    if (e.pointerId !== pointer.id) return
    if (!pointer.drag && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 14) {
      pointer.drag = true
      previous = null
      canvas.style.cursor = 'grabbing'
      onSwipe()
    }
    if (!pointer.drag) return
    const turn = (e.clientX - pointer.lastX) * Math.PI / Math.min(canvas.clientWidth * .79, 480)
    const elapsed = Math.max(8, e.timeStamp - pointer.lastTime)
    treeGroup.rotation.y += turn
    if (turn !== 0) {
      speed = clamp(speed * .44 + turn * 560 / elapsed, -5.8, 5.8)
      pointer.lastTime = e.timeStamp
    }
    pointer.lastX = e.clientX
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', e => {
    if (!pointer || pointer.id !== e.pointerId) return
    move(e)
    const ending = pointer
    pointer = null
    idle = 0
    canvas.style.cursor = ''
    if (ending.drag || e.timeStamp - ending.time > 350 || blocked()) {
      if (e.timeStamp - ending.lastTime > 85) speed = 0
      previous = null
      return
    }
    const ball = hit(e)
    if (!ball) {
      previous = null
      return
    }
    const tap = { ball, time: e.timeStamp, x: e.clientX, y: e.clientY }
    if (isDoubleTap(previous, tap)) {
      previous = null
      onOpen(ball)
    } else {
      previous = tap
      onTap(ball)
    }
  })
  canvas.addEventListener('pointerleave', () => { hover = null })
  canvas.addEventListener('pointercancel', clear)
  canvas.addEventListener('lostpointercapture', e => {
    if (pointer?.id === e.pointerId) clear()
  })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
  canvas.addEventListener('dblclick', e => e.preventDefault())
  canvas.addEventListener('keydown', e => {
    if (blocked()) return
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      clear()
      treeGroup.rotation.y += e.key === 'ArrowLeft' ? -.25 : .25
    } else if (e.key === 'Enter' || e.key === ' ') {
      const front = balls.filter(b => b.visibility > .8).sort((a, b) => b.world.z - a.world.z)
      if (front.length) onOpen(hover || front[++keyboardIndex % front.length])
    } else return
    e.preventDefault()
  })
  function update(dt) {
    if (blocked() || pointer) return hover
    idle += dt
    treeGroup.rotation.y += speed * (1 - Math.exp(-4.6 * dt)) / 4.6
    speed *= Math.exp(-4.6 * dt)
    if (idle > 3.5 && !hover) treeGroup.rotation.y += dt * .105 * Math.min(1, idle - 3.5)
    return hover
  }
  return { update, clear }
}
