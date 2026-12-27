export function createChimes(button) {
  const Audio = window.AudioContext || window.webkitAudioContext
  let ctx, enabled = false
  button.hidden = !Audio

  function setSound(value) {
    enabled = value
    button.setAttribute('aria-pressed', String(value))
    button.setAttribute('aria-label', value ? 'Выключить звук' : 'Включить звук')
  }

  function strike(frequency, offset, volume) {
    const at = ctx.currentTime + offset
    // Нецелые обертоны затихают быстрее основной частоты, как у стекла.
    for (const [partial, level, length] of [[1, 1, 1.16], [2.47, .23, .55], [3.91, .07, .31]]) {
      const osc = ctx.createOscillator()
      const envelope = ctx.createGain()
      osc.frequency.value = frequency * partial
      envelope.gain.setValueAtTime(0, at)
      envelope.gain.linearRampToValueAtTime(volume * level, at + .009)
      envelope.gain.exponentialRampToValueAtTime(.00001, at + length)
      osc.connect(envelope).connect(ctx.destination)
      osc.start(at)
      osc.stop(at + length + .01)
    }
  }

  function play(finale = false) {
    if (!enabled) return
    if (ctx.state !== 'running') ctx.resume().catch(() => setSound(false))
    strike(1030, 0, .042)
    strike(1548, .07, .022)
    if (finale) {
      strike(776, .34, .036)
      strike(1554, .48, .024)
      strike(2068, .81, .017)
    }
  }

  button.addEventListener('click', async () => {
    if (enabled) {
      setSound(false)
      await ctx.close().catch(() => {})
      return
    }
    try {
      ctx = new Audio()
      await ctx.resume()
      setSound(true)
      play()
    } catch {
      setSound(false)
    }
  })
  return { play }
}
