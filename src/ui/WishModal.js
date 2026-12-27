import { ornamentsData } from '../config/ornamentsData.js'
import { appConfig } from '../config/appConfig.js'

export function createWishModal(afterClose, onNavigate) {
  const dialog = document.getElementById('wish')
  const card = dialog.querySelector('article')
  const scroll = dialog.querySelector('.message-scroll')
  const closeButton = dialog.querySelector('.close')
  const media = dialog.querySelector('.media')
  let closing = false, drag, timer

  let previewUrl, current = -1

  function clearMedia() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      previewUrl = null
    }
    media.classList.remove('loading')
    clearTimeout(timer)
    const video = media.querySelector('video')
    if (video) {
      video.pause()
      video.currentTime = 0
      video.removeAttribute('src')
      video.load()
    }
    media.replaceChildren()
  }

  function showSlot(item, error = '') {
    const video = item.media.type === 'video'
    const slot = document.createElement('button')
    slot.className = 'slot'
    const icon = video
      ? '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4Z"/>'
      : '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m3 18 5-5 4 4 4-6 5 6"/>'
    slot.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>
      <strong>Место для ${video ? 'видео' : 'фото'}</strong>
      <span>${video ? 'MP4' : 'JPEG / PNG / WebP'}</span>
      <small>Файл останется в вашем браузере</small>`
    if (error) slot.querySelector('span').textContent = error
    const input = document.createElement('input')
    input.type = 'file'
    input.hidden = true
    const formats = video ? ['video/mp4'] : ['image/jpeg', 'image/png', 'image/webp']
    input.accept = formats.join(',')
    slot.onclick = () => input.click()
    input.onchange = () => {
      const file = input.files[0]
      if (!file || !input.isConnected) return
      if (!formats.includes(file.type)) {
        slot.querySelector('span').textContent = 'Выберите файл поддерживаемого формата'
        return
      }
      loadMedia(item, file)
    }
    media.append(slot, input)
  }

  function loadMedia(item, file) {
    clearMedia()
    media.hidden = !item.media
    if (!item.media) return
    if (appConfig.templateMode && !file) return showSlot(item)
    if (file) previewUrl = URL.createObjectURL(file)
    const isVideo = item.media.type === 'video'
    const asset = document.createElement(isVideo ? 'video' : 'img')
    media.classList.add('loading')
    const ready = () => {
      if (!media.contains(asset)) return
      clearTimeout(timer)
      media.classList.remove('loading')
    }
    const failed = () => {
      if (!media.contains(asset)) return
      ready()
      clearMedia()
      if (file) return showSlot(item, 'Не удалось открыть файл. Выберите другой')
      const retry = document.createElement('button')
      retry.textContent = 'Не загрузилось. Попробовать ещё раз'
      retry.className = 'retry'
      retry.onclick = () => loadMedia(item)
      media.append(retry)
    }
    asset.onerror = failed
    timer = setTimeout(failed, 20000)
    if (isVideo) {
      asset.controls = asset.playsInline = true
      asset.setAttribute('webkit-playsinline', '')
      asset.preload = 'metadata'
      asset.setAttribute('aria-label', item.title)
      // iOS может ждать нажатия Play даже после загрузки метаданных.
      asset.onloadedmetadata = asset.onplaying = ready
      for (const event of ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointerup']) {
        asset.addEventListener(event, e => { drag = null; e.stopPropagation() }, { passive: true })
      }
      media.append(asset)
    } else {
      const photo = document.createElement('button')
      photo.className = 'photo'
      photo.setAttribute('aria-label', 'Посмотреть целиком')
      photo.onclick = () => {
        const whole = photo.classList.toggle('whole')
        photo.setAttribute('aria-label', whole ? 'Обрезать по рамке' : 'Посмотреть целиком')
      }
      asset.alt = item.title
      asset.onload = ready
      photo.append(asset)
      media.append(photo)
    }
    asset.src = previewUrl || item.media.src
    if (file) {
      const reset = document.createElement('button')
      reset.className = 'reset-media'
      reset.textContent = 'Убрать из предпросмотра'
      reset.onclick = () => loadMedia(item)
      media.append(reset)
    }
  }

  function open(item) {
    dialog.style.setProperty('--accent', item.color)
    current = ornamentsData.indexOf(item)
    dialog.querySelector('nav').classList.toggle('final', current < 0)
    dialog.querySelector('.badge').textContent = current < 0 ? 'Все желания открыты'
      : String(current + 1).padStart(2, '0') + ' / ' + ornamentsData.length
    dialog.querySelector('h2').textContent = item.title
    dialog.querySelector('.message').textContent = item.text
    dialog.querySelector('footer').textContent = item.caption || item.date || ''
    drag = null
    loadMedia(item)
    if (!dialog.open) dialog.showModal()
    scroll.scrollTop = 0
  }
  function step(direction) {
    if (closing || current < 0) return
    const n = ornamentsData.length
    const item = ornamentsData[(current + direction + n) % n]
    onNavigate(item)
    open(item)
  }
  dialog.querySelector('.previous').onclick = () => step(-1)
  dialog.querySelector('.next').onclick = () => step(1)
  dialog.addEventListener('keydown', e => {
    if (e.target.closest('video') || e.altKey || e.metaKey || e.ctrlKey) return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      step(e.key === 'ArrowLeft' ? -1 : 1)
    }
  })

  function close() {
    if (closing || !dialog.open) return
    closing = true
    const video = media.querySelector('video')
    if (video) {
      video.pause()
      video.currentTime = 0
    }
    dialog.classList.add('leaving')
    setTimeout(() => {
      clearMedia()
      dialog.close()
      dialog.classList.remove('leaving')
      closing = false
      afterClose()
    }, 175)
  }
  closeButton.addEventListener('click', close)
  dialog.addEventListener('cancel', e => {
    e.preventDefault()
    close()
  })
  dialog.addEventListener('click', e => {
    if (e.target === dialog) close()
  })

  // Длинный текст прокручивается как обычно. Тянуть карточку за текст
  // можно только от начала прокрутки, за ручку можно всегда.
  function down(x, y, target) {
    drag = !target.closest('.handle') && scroll.scrollTop > 0 ? null : { x, y }
  }
  function up(x, y) {
    if (drag && y - drag.y > 74 && y - drag.y > 1.4 * Math.abs(x - drag.x)) close()
    drag = null
  }
  card.addEventListener('touchstart', e => {
    if (e.touches.length === 1) down(e.touches[0].clientX, e.touches[0].clientY, e.target)
    else drag = null
  }, { passive: true })
  card.addEventListener('touchend', e => up(e.changedTouches[0].clientX, e.changedTouches[0].clientY))
  card.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') down(e.clientX, e.clientY, e.target)
  })
  card.addEventListener('pointerup', e => {
    if (e.pointerType !== 'touch') up(e.clientX, e.clientY)
  })
  return { open, close, get visible() { return dialog.open } }
}
