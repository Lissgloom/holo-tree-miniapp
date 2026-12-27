import '@fontsource/great-vibes/cyrillic.css'
import '@fontsource/great-vibes/latin.css'
import './styles/main.css'
import { createChimes } from './audio/chimes.js'
import { Group } from 'three'
import { appConfig } from './config/appConfig.js'
import { FINAL_WISH, ornamentsData } from './config/ornamentsData.js'
import { initTelegram } from './telegram.js'
import { createRenderer } from './scene/createRenderer.js'
import { createTree, createStar } from './scene/createTree.js'
import { createOrnaments } from './scene/createOrnaments.js'
import { createSnow } from './scene/createSnow.js'
import { createFireworks } from './scene/fireworks.js'
import { createInteraction } from './scene/interaction.js'
import { createHints, readOpened } from './ui/OnboardingHint.js'
import { createWishModal } from './ui/WishModal.js'
import { createPalette, rgb } from './ui/ColorPaletteDock.js'

const gift = document.getElementById('gift')
const canvas = document.getElementById('scene')
const dock = document.getElementById('palette')
const focus = document.getElementById('focus')
const title = document.querySelector('h1')
const feedback = initTelegram()
const chimes = createChimes(document.getElementById('sound'))
const opened = readOpened(ornamentsData)
const hints = createHints(opened, ornamentsData.length)
if (appConfig.dedication) {
  title.hidden = false
  title.classList.toggle('long', appConfig.dedication.length > 14)
  title.textContent = appConfig.dedication
  document.title = appConfig.dedication + ' · Ёлка с пожеланиями'
}

let busy = false, finale = false, fireworks, interaction
const modal = createWishModal(() => {
  if (finale) {
    finale = false
    fireworks?.celebrate()
    chimes.play(true)
    setTimeout(() => modal.open(FINAL_WISH), fireworks ? 1800 : 0)
  } else {
    busy = false
    interaction?.clear()
  }
}, item => {
  feedback.selection()
  markRead(item)
})

function markRead(item) {
  if (opened.has(item.id)) return
  hints.record(item.id)
  if (opened.size === ornamentsData.length) finale = true
}

function finishLoading() {
  const splash = document.getElementById('splash')
  splash.classList.add('done')
  setTimeout(() => splash.remove(), 550)
}

document.getElementById('count').addEventListener('click', () => {
  if (busy || opened.size !== ornamentsData.length) return
  busy = true
  interaction?.clear()
  hints.hide()
  modal.open(FINAL_WISH)
})

function openWish(item, position) {
  if (busy) return
  busy = true
  feedback.success()
  hints.hide()
  interaction?.clear()
  markRead(item)
  chimes.play()
  if (position) fireworks.burst(position, item.color)
  setTimeout(() => modal.open(item), position ? 230 : 0)
}

function start(context) {
  const view = createRenderer(canvas, context)
  const { scene, camera, light } = view
  const treeGroup = new Group()
  treeGroup.name = 'treeGroup'
  const display = new Group()
  display.rotation.x = .083
  display.add(treeGroup)
  const crown = createTree(light)
  const star = createStar(light)
  const ornaments = createOrnaments(ornamentsData, opened, light)
  treeGroup.add(crown, star, ornaments.group)
  scene.add(display, createSnow(light))
  fireworks = createFireworks(scene, light)

  const palette = createPalette(appConfig.moods, feedback, (hsv, wave) => {
    if (wave) light.uWave.value = light.uTime.value
    light.uSky.value.fromArray(hsv.sky)
    light.uColor.value.fromArray(rgb(hsv.h, 1 - (1 - hsv.s) ** 1.66))
    light.uVal.value = hsv.v
  })
  dock.addEventListener('pointerdown', hints.hide)
  interaction = createInteraction({
    canvas, camera, treeGroup, balls: ornaments.balls,
    onTap(ball) {
      ball.tapAt = light.uTime.value
      feedback.tap()
      hints.tap()
    },
    onSwipe: hints.hide,
    onOpen: ball => openWish(ball.item, ball.world),
    blocked: () => busy,
  })

  let immersive = false
  const header = gift.querySelector('header')
  function layout() {
    const { width, height } = gift.getBoundingClientRect()
    if (width < 1 || height < 1) return
    const top = immersive ? header.getBoundingClientRect().top : header.getBoundingClientRect().bottom + 3
    const bottom = immersive ? dock.getBoundingClientRect().bottom - 10 : dock.getBoundingClientRect().top - 9
    view.resize(width, height)
    view.frame(top, bottom)
    // На узких экранах увеличиваем шаг ярусов, сохраняя пропорции звезды и шаров.
    treeGroup.scale.y = light.uStretch.value
    star.scale.y = 1 / treeGroup.scale.y
    for (const { hitbox } of ornaments.balls) hitbox.scale.y = hitbox.scale.x / treeGroup.scale.y
    gift.style.setProperty('--dock-top', bottom + 'px')
  }
  const observer = new ResizeObserver(layout)
  for (const el of [gift, dock, header]) observer.observe(el)
  window.addEventListener('resize', layout)
  layout()

  function toggleFocus() {
    immersive = !immersive
    gift.classList.toggle('immersive', immersive)
    dock.inert = immersive
    document.getElementById('count').inert = immersive
    focus.setAttribute('aria-pressed', immersive)
    focus.setAttribute('aria-label', immersive ? 'Показать панель и надписи' : 'Скрыть панель и надписи')
    focus.querySelector('path').setAttribute('d', immersive
      ? 'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5'
      : 'M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4')
    hints.hide()
    layout()
  }
  focus.addEventListener('click', toggleFocus)
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && immersive && !busy) toggleFocus()
  })

  let animation, last
  let first = true
  function render(now) {
    if (modal.visible) {
      last = undefined
      return
    }
    const elapsed = last === undefined ? 0 : (now - last) * .001
    last = now
    const dt = Math.max(0, Math.min(.1, elapsed))
    const time = light.uTime.value += dt
    palette.update(dt)
    const hover = interaction.update(dt)
    // Объёмную звезду слегка поворачиваем, сохраняя читаемый силуэт в любом ракурсе.
    star.rotation.y = -treeGroup.rotation.y + .34 * Math.sin(time * .71)
    ornaments.update(time, hover)
    fireworks.update(time)
    view.renderer.render(scene, camera)
    if (first) {
      first = false
      requestAnimationFrame(() => { finishLoading(); hints.intro() })
    }
    view.sample(elapsed)
    animation = requestAnimationFrame(render)
  }
  function resume() {
    cancelAnimationFrame(animation)
    interaction.clear()
    last = undefined
    if (!document.hidden && !context.isContextLost()) animation = requestAnimationFrame(render)
  }
  document.addEventListener('visibilitychange', resume)
  canvas.addEventListener('webglcontextlost', () => cancelAnimationFrame(animation))
  canvas.addEventListener('webglcontextrestored', resume)
  resume()
  document.getElementById('wish').addEventListener('close', resume)
}

const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
if (gl) {
  start(gl)
} else {
  // Даже на устройстве без WebGL все пожелания остаются доступны.
  const fallback = document.getElementById('fallback')
  canvas.hidden = dock.hidden = focus.hidden = true
  fallback.hidden = false
  finishLoading()
  let next = Math.max(0, ornamentsData.findIndex(o => !opened.has(o.id)))
  fallback.querySelector('button').addEventListener('click', () => {
    openWish(ornamentsData[next])
    next = (next + 1) % ornamentsData.length
  })
}
