import { mix } from '../scene/shared.js'

const presets = [
  ['Ледяной синий', 212, .92], ['Бирюза', 181, .95], ['Изумруд', 151, .91],
  ['Лайм', 89, .87], ['Золото', 46, .93], ['Коралл', 13, .82],
  ['Неоновый розовый', 330, .87], ['Фиолетовый', 266, .82],
  ['Снежно-белый', 216, .025], ['Иней', 218, .48], ['Мята', 164, .38],
  ['Розовый кварц', 340, .32], ['Лаванда', 249, .32], ['Персик', 22, .40],
  ['Сирень', 290, .32], ['Шампань', 44, .31],
]

export function rgb(h, s, v = 1) {
  return [5, 3, 1].map(n => {
    const k = (n + h / 60) % 6
    return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))
  })
}
function cssColor(h, s, v = 1) {
  return 'rgb(' + rgb(h, s, v).map(v => Math.round(v * 255)).join(',') + ')'
}

export function createPalette(moods, feedback, onChange) {
  const panel = document.querySelector('#palette')
  const sky = color => color.slice(1).match(/../g).map(v => parseInt(v, 16) / 255)
  const values = { ...moods[0], sky: sky(moods[0].sky) }
  const sliders = [
    ['h', 'Hue', 'Оттенок', 0, 360, 1],
    ['s', 'Sat', 'Насыщенность', 0, 1, .01],
    ['v', 'Val', 'Яркость', .5, 3, .01],
  ]
  panel.innerHTML = `
    <div class="dock-head">
      <div class="palette-tabs" role="group" aria-label="Режим палитры">
        <button data-view="moods" aria-pressed="true">Настроения</button>
        <button data-view="colors" aria-pressed="false">Цвета</button>
      </div>
      <button class="rainbow" aria-pressed="false"><i></i>Перелив</button>
    </div>
    <div class="moods" role="group" aria-label="Настроения"></div>
    <div class="swatches">
      <div class="preview" role="img" aria-label="Текущий цвет"></div>
      <div class="tiles"></div>
    </div>
    <div class="sliders">
      ${sliders.map(([key, label, title, min, max, step]) => `
        <label class="channel ${key}">
          <span>${label}</span><output for="slider-${key}"></output>
          <input type="range" id="slider-${key}" aria-label="${title}" min="${min}" max="${max}" step="${step}">
        </label>`).join('')}
    </div>
    <button class="toggle" type="button" aria-label="Свернуть палитру">
      <svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      <svg class="slider-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/></svg>
      <span>Ползунки</span>
    </button>`
  const rainbow = panel.querySelector('.rainbow')
  const toggle = panel.querySelector('.toggle')
  const tiles = panel.querySelector('.tiles')
  const channels = sliders.map(([key]) => ({
    key, input: panel.querySelector('.' + key + ' input'), output: panel.querySelector('.' + key + ' output'),
  }))
  let auto = false, fade = null
  const tabs = panel.querySelectorAll('[data-view]')
  function switchView(view) {
    panel.dataset.mode = view
    tabs.forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.view === view))
  }
  tabs.forEach(tab => tab.onclick = () => switchView(tab.dataset.view))
  switchView('moods')

  const icons = [
    'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M20 14l-4 1 1 4M4 14l4 1-1 4M20 10l-4-1 1-4',
    'M3 13C5 6 10 19 13 10s6 3 8-4M3 18c3-6 7 6 11-3 3-7 5 2 7-4',
    'M3 9l5-6h8l5 6-9 12L3 9Zm0 0h18M12 3 8 9l4 12 4-12-4-6',
    'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    'M20 14a9 9 0 1 1-10-11 8 8 0 0 0 10 11ZM17 3v6m-3-3h6',
  ]
  function markMood(index) {
    moodButtons.forEach((button, i) => button.setAttribute('aria-pressed', index === i))
  }
  const moodButtons = moods.map((mood, i) => {
    const button = document.createElement('button')
    button.style.setProperty('--tint', cssColor(mood.h, Math.min(.69, mood.s)))
    button.innerHTML = `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i] || icons[0]}"/></svg></i>`
    const name = document.createElement('span')
    name.textContent = mood.name
    button.append(name)
    button.onclick = () => {
      markMood(i)
      transition({ ...mood, sky: sky(mood.sky) })
      onChange(values, true)
    }
    panel.querySelector('.moods').append(button)
    return button
  })
  markMood(0)

  function transition(target) {
    setAuto(false)
    fade = { start: { ...values }, target, t: 0, arc: (target.h - values.h + 540) % 360 - 180 }
    feedback.selection()
  }
  const buttons = presets.map(([label, h, s]) => {
    const button = document.createElement('button')
    button.setAttribute('aria-label', label)
    button.title = label
    button.style.setProperty('--tile', cssColor(h, s))
    button.addEventListener('click', () => {
      markMood(-1)
      transition({ ...values, h, s })
    })
    tiles.append(button)
    return button
  })

  function sync() {
    const { h, s, v } = values
    panel.style.setProperty('--color', cssColor(h, s, Math.min(1, .38 + .29 * v)))
    panel.style.setProperty('--hue', cssColor(h, 1))
    panel.style.setProperty('--bright', cssColor(h, s))
    for (const { key, input, output } of channels) {
      const val = values[key].toFixed(key === 'h' ? 0 : 2)
      if (input.valueAsNumber !== +val) input.value = val
      if (output.textContent !== val) output.textContent = val
    }
    buttons.forEach((node, i) => {
      const chosen = !auto && h === presets[i][1] && s === presets[i][2]
      if (node.getAttribute('aria-pressed') !== String(chosen)) node.setAttribute('aria-pressed', chosen)
    })
    onChange(values)
  }
  function setAuto(state) {
    auto = state
    rainbow.setAttribute('aria-pressed', state)
  }
  rainbow.addEventListener('click', () => {
    fade = null
    markMood(-1)
    setAuto(!auto)
    if (auto && values.s < .09) values.s = .48
    feedback.selection()
    sync()
  })
  channels.forEach(({ key, input }) => {
    input.addEventListener('input', () => {
      fade = null
      setAuto(false)
      markMood(-1)
      values[key] = input.valueAsNumber
      sync()
    })
    input.addEventListener('change', () => feedback.selection())
  })
  function setCompact(compact) {
    panel.classList.toggle('compact', compact)
    toggle.setAttribute('aria-expanded', !compact)
    toggle.setAttribute('aria-label', compact ? 'Ползунки' : 'Свернуть палитру')
  }
  toggle.addEventListener('click', () => {
    setCompact(!panel.classList.contains('compact'))
  })
  setCompact(window.innerHeight < 650)
  sync()

  function update(dt) {
    if (fade) {
      fade.t = Math.min(1, fade.t + dt * 4)
      const f = fade.t * fade.t * (3 - 2 * fade.t)
      values.h = (fade.start.h + fade.arc * f + 360) % 360
      const { start, target } = fade
      values.s = mix(start.s, target.s, f)
      values.v = mix(start.v, target.v, f)
      values.sky = start.sky.map((c, i) => mix(c, target.sky[i], f))
      if (fade.t >= 1) {
        Object.assign(values, target)
        fade = null
      }
      sync()
    } else if (auto) {
      values.h = (values.h + dt * 20) % 360
      sync()
    }
  }
  return { update }
}
