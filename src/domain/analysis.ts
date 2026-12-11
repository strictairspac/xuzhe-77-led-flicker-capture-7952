import type { Finding, Item, Parameters, PlotBlock, PlotPath, Result } from '../core/types'

type Trace = { label: string; levels: number[]; spread: number; darkest: number; brightest: number }
const epsilon = 1e-8

function litBefore(moment: number, period: number, duty: number): number {
  const cycles = Math.floor(moment / period)
  return cycles * period * duty + Math.min(period * duty, moment - cycles * period)
}

function profile(trace: Trace): Result['plot']['layout'] {
  const width = 200
  const height = 100
  const guides: PlotPath[] = [25, 50, 75].map(level => ({ points: [[0, level], [width, level]], tone: 'neutral' }))
  const last = trace.levels.length - 1
  const space = width / last
  const points: [number, number][] = trace.levels.map((level, row) => [row * space, 100 - level])
  const vertices = new Set<number>([0, trace.darkest, trace.brightest, last])
  const span = Math.max(1, Math.ceil(last / 250))
  for (let row = 0; row < last; row += span) {
    let dark = row
    let bright = row
    for (let candidate = row + 1; candidate < Math.min(row + span, last); candidate++) {
      if ((trace.levels[candidate] ?? 0) < (trace.levels[dark] ?? 0)) dark = candidate
      if ((trace.levels[candidate] ?? 0) > (trace.levels[bright] ?? 0)) bright = candidate
    }
    vertices.add(dark)
    vertices.add(bright)
  }
  const chartPoints = [...vertices].sort((a, b) => a - b).flatMap(row => {
    const point = points[row]
    return point ? [point] : []
  })
  const blocks: PlotBlock[] = trace.spread > epsilon ? [trace.darkest, trace.brightest].map(row => ({
    x: Math.max(0, Math.min(width - 1, row * space - .5)), y: 0, width: 1, height, tone: 'warn',
  })) : []
  return { width, height, paths: [...guides, { points: chartPoints, tone: trace.spread > epsilon ? 'warn' : 'good' }], blocks }
}

export function evaluate(items: Item[], p: Parameters): Result {
  const shutter = Number(p.shutter)
  const readout = Number(p.readout)
  const rows = Number(p.rows)
  const limit = Number(p.limit)
  const plot: Result['plot'] = { title: '行间峰谷差', unit: '百分点', variant: 'bars', marks: [] }
  if (!(Number.isFinite(shutter + readout + limit) && shutter > 0 && readout >= 0 && limit >= 0
    && limit <= 100 && Number.isInteger(rows) && rows >= 2 && rows <= 4096)) {
    return { headline: '请核对取景参数', summary: '快门时间须为正，曝光曲线需 2–4096 行且允许变化在 0–100 个百分点。', metrics: [], findings: [], plot }
  }

  let valid = 0
  let beyond = 0
  let widest: Trace | undefined
  const findings: Finding[] = []
  for (const item of items) {
    const { values } = item
    const frequency = Number(values.frequency)
    const duty = Number(values.duty) / 100
    const baseline = Number(values.low)
    const scan = Number(values.scan) * readout
    const phase = Number(values.phase) / 360
    if (!(Number.isFinite(frequency + duty + baseline + scan + phase)
      && frequency > 0 && duty >= 0 && duty <= 1 && baseline >= 0 && baseline <= 100 && scan >= 0)) {
      findings.push({ id: item.id, title: item.name, value: '测项无效', detail: '频率须为正，亮度和占比需在 0–100%，首末行扫描时间不能为负。', tone: 'warn' })
      continue
    }
    valid++
    const period = 1000 / frequency
    const initial = phase * period
    const levels: number[] = []
    let minimum = 100
    let maximum = 0
    let darkest = 0
    let brightest = 0
    for (let row = 0; row < rows; row++) {
      const start = initial + scan * row / (rows - 1)
      const lightOn = Math.max(0, Math.min(shutter, litBefore(start + shutter, period, duty) - litBefore(start, period, duty)))
      const intensity = baseline + (100 - baseline) * lightOn / shutter
      if (intensity < minimum) {
        minimum = intensity
        darkest = row
      }
      if (intensity > maximum) {
        maximum = intensity
        brightest = row
      }
      levels.push(intensity)
    }
    const spread = Math.max(0, maximum - minimum)
    const exceeds = spread - limit > epsilon
    if (exceeds) beyond++
    if (!widest || widest.spread < spread) widest = { label: item.name, levels, spread, darkest, brightest }
    findings.push({
      id: item.id, title: item.name, value: `${spread.toFixed(2)} 个百分点`, tone: exceeds ? 'warn' : 'good',
      detail: `逐行最暗 ${minimum.toFixed(1)}%，最亮 ${maximum.toFixed(1)}%。脉冲周期 ${period.toFixed(2)} ms，首末行起拍时间差 ${scan.toFixed(2)} ms。`,
    })
    plot.marks.push({ label: item.name, value: spread, limit, group: item.group })
  }

  return {
    headline: !valid ? '等待有效灯牌数据' : beyond ? `${beyond} 块灯牌行差超限` : valid < items.length ? '先复核无效测项' : '有效灯牌行差均在限内',
    summary: widest ? `采用 ${shutter} ms 快门逐行积分。图中横向从首行走到末行，纵向显示最明显的「${widest.label}」亮度。`
      : '请填写灯牌脉冲频率、高亮占比、低相亮度和扫描参数。',
    metrics: [
      { label: '复拍候选', value: `${beyond} / ${valid}`, detail: `允许峰谷变化 ${limit} 个百分点` },
      { label: '最大行差', value: widest ? `${widest.spread.toFixed(2)} 个百分点` : '—', detail: widest?.label ?? '待量取' },
      { label: '每牌取景行数', value: `${rows} 行`, detail: '覆盖首末行扫描起拍时间' },
    ],
    findings,
    plot: widest ? { ...plot, title: '最大变化灯牌的逐行亮度', layout: profile(widest) } : plot,
  }
}
