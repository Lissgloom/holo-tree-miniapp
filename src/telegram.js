// SDK загружается асинхронно, чтобы сетевые ограничения не задерживали сцену.
export function initTelegram() {
  let tg
  function call(fn, version) {
    try {
      if (tg && (!version || !tg.isVersionAtLeast || tg.isVersionAtLeast(version))) fn(tg)
    } catch {
      // Старый клиент или обычная вкладка без интерфейса Telegram.
    }
  }
  function connect() {
    const app = window.Telegram?.WebApp
    if (!app || app.platform === 'unknown' || app === tg) return
    tg = app
    call(t => t.ready())
    call(t => t.expand())
    call(t => t.disableVerticalSwipes?.(), '7.7')
    call(t => t.setHeaderColor?.('#020308'), '6.9')
    call(t => t.setBackgroundColor?.('#020308'), '6.1')
  }
  document.querySelector('#telegram-sdk').addEventListener('load', connect)
  connect()
  return {
    selection: () => call(t => t.HapticFeedback?.selectionChanged(), '6.1'),
    tap: () => call(t => t.HapticFeedback?.impactOccurred('light'), '6.1'),
    success: () => call(t => t.HapticFeedback?.notificationOccurred('success'), '6.1'),
  }
}
