const storageKey = 'holo-tree:opened:v1'
const hintKey = 'holo-tree:intro:v1'

export function readOpened(data) {
  try {
    const ids = new Set(JSON.parse(localStorage.getItem(storageKey)))
    return new Set(data.map(o => o.id).filter(id => ids.has(id)))
  } catch {
    return new Set()
  }
}

export function createHints(opened, total) {
  const hint = document.getElementById('hint')
  const counter = document.getElementById('count')
  const guidance = 'Крути ёлку ↔  •  Тапни дважды на шарик ✨'
  let timeout
  function hide() {
    clearTimeout(timeout)
    hint.classList.remove('shown')
  }
  function show(message, duration = 4000, top = false) {
    hide()
    hint.textContent = message
    hint.classList.toggle('top', top)
    hint.classList.add('shown')
    timeout = setTimeout(hide, duration)
  }
  function sync() {
    counter.querySelector('strong').textContent = opened.size
    counter.querySelector('#total').textContent = total
    counter.setAttribute('aria-label', `Открыто ${opened.size} из ${total}. ${opened.size === total ? 'Открыть поздравление' : 'Показать подсказку'}`)
  }
  function record(id) {
    opened.add(id)
    sync()
    try {
      localStorage.setItem(storageKey, JSON.stringify([...opened]))
    } catch { /* В приватной вкладке прогресс останется до перезагрузки. */ }
  }
  counter.addEventListener('click', () => opened.size < total && show(document.getElementById('scene').hidden
    ? 'Кнопка открывает пожелания по очереди'
    : 'Крути ёлку влево-вправо и тапай дважды по шарикам'))
  function intro() {
    if (opened.size) return
    try {
      if (localStorage.getItem(hintKey)) return
      localStorage.setItem(hintKey, '1')
    } catch { /* Подсказка сработает и без хранилища. */ }
    show(guidance)
  }
  sync()
  return { intro, record, hide, tap: () => !opened.size && show('Тапни ещё раз, чтобы открыть ✨', 1800, true) }
}
