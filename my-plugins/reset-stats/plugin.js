// 各家额度「提前重置」次数：离预定重置还有 10 分钟以上，某个窗口的用量却掉了 15 个百分点以上，记一次。
// 规则和桌宠自己判 GPT reset 庆祝的一致（index.html quotaEvent），这里改看 bars，Claude 增强版 mod 的额度也能认。
// 次数存 localStorage，显示在名牌下额度行的最后一行。
(function (root) {
  const KEY = 'crosspet-plugin-reset-stats'
  const EARLY = 600, DROP = 15
  const NAMES = { claude: 'Claude', gpt: 'GPT', gemini: 'Gemini', deepseek: 'DeepSeek', glm: 'GLM', kimi: 'Kimi', grok: 'Grok', qwen: '千问', minimax: 'MiniMax', doubao: '豆包' }

  // store: { counts: { id: n }, windows: { id: { label: { used, reset } } } }；返回这次是否算一次提前重置
  function observe(store, id, q, nowSec) {
    if (!q || !Array.isArray(q.bars)) return false
    const bars = q.bars.filter(b => b && typeof b.label === 'string' && typeof b.left === 'number')
    if (!bars.length) return false
    const prev = store.windows[id] || {}, next = {}
    let early = false
    for (const b of bars) {
      const used = (1 - b.left) * 100, p = prev[b.label]
      if (p && p.reset && nowSec < p.reset - EARLY && p.used - used >= DROP) early = true
      next[b.label] = { used, reset: b.reset || 0 }
    }
    store.windows[id] = next
    if (!(id in store.counts)) store.counts[id] = 0
    if (early) store.counts[id] += 1
    return early
  }

  function line(store) {
    const ids = Object.keys(store.counts)
    if (!ids.length) return ''
    return '提前重置 ' + ids.map(id => `${NAMES[id] || id} ${store.counts[id]}`).join(' · ')
  }

  if (typeof module !== 'undefined') module.exports = { observe, line }
  if (!root.CrossPet) return

  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.counts && s.windows) return s } catch {} return { counts: {}, windows: {} } }
  const store = load()
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)) } catch {} }

  // 额度行会被桌宠反复整块重画（换角色、换样式、到点刷新），重画后把这一行补回去
  const box = document.getElementById('quota')
  function paint() {
    const text = line(store)
    let el = [...box.children].find(c => c.className === 'reset-stats')
    const others = [...box.children].filter(c => c !== el)
    if (!text || !others.length) { if (el) el.remove(); return }
    if (!el) { el = document.createElement('div'); el.className = 'reset-stats'; el.style.opacity = '0.75' }
    el.style.gridColumn = box.classList.contains('agg') || box.classList.contains('bars') ? '1 / -1' : ''
    if (el.textContent !== text) el.textContent = text
    if (box.children[box.children.length - 1] !== el) box.appendChild(el)
  }
  new MutationObserver(paint).observe(box, { childList: true })

  // 提前重置时桌宠自己会庆祝（GPT），这里只计数，不抢她的台词
  CrossPet.on('quota', (id, q) => { observe(store, id, q, Date.now() / 1000); save(); paint() })
  CrossPet.on('character', paint)
  // 插件在桌宠启动后才加载，开头那一轮额度已经发过了：从页面里已有的额度补上
  if (typeof quota === 'object' && quota) for (const [id, q] of Object.entries(quota)) observe(store, id, q, Date.now() / 1000)
  save()
  paint()
})(typeof window !== 'undefined' ? window : globalThis)
