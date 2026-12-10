// node --test my-plugins/reset-stats/test.js
const test = require('node:test')
const assert = require('node:assert')
const { observe, line } = require('./plugin.js')

const fresh = () => ({ counts: {}, windows: {} })
const q = (left5, left7, reset5 = 10000, reset7 = 50000) => ({ bars: [{ label: '5小时', left: left5, reset: reset5 }, { label: '本周', left: left7, reset: reset7 }] })

test('离预定重置还早、用量大跌：算一次提前重置', () => {
  const s = fresh()
  assert.strictEqual(observe(s, 'claude', q(0.3, 0.27), 1000), false)
  assert.strictEqual(observe(s, 'claude', q(1, 0.27, 28000), 2000), true)
  assert.strictEqual(s.counts.claude, 1)
  assert.strictEqual(observe(s, 'claude', q(1, 0.27, 28000), 2100), false)   // 同一次重置不重复算
  assert.strictEqual(s.counts.claude, 1)
})

test('到点正常重置、小幅波动、首次看到：不算', () => {
  const s = fresh()
  observe(s, 'gpt', q(0.2, 0.5), 1000)
  assert.strictEqual(observe(s, 'gpt', q(1, 0.5, 28000), 9500), false)   // 离 5 小时重置不到 10 分钟
  assert.strictEqual(observe(s, 'gpt', q(0.9, 0.6, 28000), 9600), false)  // 本周只回了 10 个点
  assert.strictEqual(s.counts.gpt, 0)
})

test('没有 bars 的额度（余额）不计入', () => {
  const s = fresh()
  assert.strictEqual(observe(s, 'deepseek', { text: '余额 ¥12' }, 1000), false)
  assert.deepStrictEqual(s.counts, {})
})

test('显示行', () => {
  const s = fresh()
  assert.strictEqual(line(s), '')
  observe(s, 'claude', q(0.3, 0.27), 1000); observe(s, 'claude', q(1, 0.27, 28000), 2000); observe(s, 'gpt', q(0.5, 0.5), 1000)
  assert.strictEqual(line(s), '提前重置 Claude 1 · GPT 0')
})
