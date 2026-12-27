export function createWishModal(afterClose) {
  const dialog = document.getElementById('wish')
  const card = dialog.querySelector('article')
  const scroll = dialog.querySelector('.message-scroll')
  const closeButton = dialog.querySelector('.close')
  const media = dialog.querySelector('.media')
  let closing = false, drag, timer

  function clearMedia() {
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

  function loadMedia(item) {
    clearMedia()
    media.hidden = !item.media
    if (!item.media) return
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
    asset.src = item.media.src
  }

  function open(item) {
    dialog.style.setProperty('--accent', item.color)
    dialog.querySelector('.badge').textContent = item.id ? `Шарик № ${item.id}` : 'Все желания открыты'
    dialog.querySelector('h2').textContent = item.title
    dialog.querySelector('.message').textContent = item.text
    dialog.querySelector('footer').textContent = item.caption || item.date || ''
    drag = null
    loadMedia(item)
    dialog.showModal()
    scroll.scrollTop = 0
  }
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
