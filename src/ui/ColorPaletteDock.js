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

export function createPalette(initial, feedback, onChange) {
  const panel = document.querySelector('#palette')
  const values = { ...initial }
  const sliders = [
    ['h', 'Hue', 'Оттенок', 0, 360, 1],
    ['s', 'Sat', 'Насыщенность', 0, 1, .01],
    ['v', 'Val', 'Яркость', .5, 3, .01],
  ]
  panel.innerHTML = `
    <div class="dock-head">
      <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20h1a2 2 0 0 0 1.4-3.4A2.7 2.7 0 0 1 16.3 14H19a3 3 0 0 0 3-3C22 6 17.3 2 12 2Z"/><g fill="currentColor" stroke="none"><circle cx="6.5" cy="12.6" r="1.35"/><circle cx="8.7" cy="8" r="1.35"/><circle cx="13.2" cy="6.7" r="1.35"/><circle cx="17.2" cy="9.4" r="1.35"/></g></svg>Цвет ёлки</h2>
      <button class="rainbow" aria-pressed="false"><i></i>Перелив</button>
    </div>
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
  const buttons = presets.map(([label, h, s]) => {
    const button = document.createElement('button')
    button.setAttribute('aria-label', label)
    button.title = label
    button.style.setProperty('--tile', cssColor(h, s))
    button.addEventListener('click', () => {
      setAuto(false)
      fade = { start: { ...values }, h, s, t: 0, arc: (h - values.h + 540) % 360 - 180 }
      feedback.selection()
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
    setAuto(!auto)
    if (auto && values.s < .09) values.s = .48
    feedback.selection()
    sync()
  })
  channels.forEach(({ key, input }) => {
    input.addEventListener('input', () => {
      fade = null
      setAuto(false)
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
      values.s = mix(fade.start.s, fade.s, f)
      if (fade.t >= 1) {
        values.h = fade.h
        values.s = fade.s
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
