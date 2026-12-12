import { evaluate } from './analysis'
import { scenarios } from './controls'
import { seedRecords } from './records'
import {
  ACTION_SHUTTER_SCENE,
  CLOSURE_WITNESS,
  MACHINE_CAPACITY,
  ORIGINAL_LIGHT_SCENE,
} from '../core/machine'
import type { Handoff, Snapshot, State } from '../core/types'

export type ClosureFixtureOptions = {
  /** 是否同时放入「动作快门」场（事故状态：两份都进机，总数 65）。 */
  includeAction?: boolean
  /** 是否已给「闭馆前原灯位」签上「闭馆见证」。 */
  signOriginal?: boolean
  /** 复核员签名/签发人名称。 */
  signer?: string
}

/**
 * 构造「闭馆换灯」离线机的标准机内数据：
 * 63 份已签名场次 + 1 份待复核的「闭馆前原灯位」= 容量 64。
 * 可选地再放入「动作快门」形成总数 65 的争位/溢位状态，
 * 或直接带上原灯位的「闭馆见证」签发。
 *
 * 该夹具与隐藏演练使用的 localStorage 形状一致（同一存储键），
 * 也供页面上的「装入闭馆演练数据」入口和自动化复测使用。
 */
export function buildClosureState(options: ClosureFixtureOptions = {}): State {
  const { includeAction = false, signOriginal = false, signer = '复核员' } = options
  const items = structuredClone(seedRecords)
  const runs: Snapshot[] = []
  const handoffs: Handoff[] = []
  const base = Date.parse('2026-12-11T13:00:00+08:00')

  for (let i = 1; i <= MACHINE_CAPACITY - 1; i += 1) {
    const preset = scenarios[i % scenarios.length]
    const at = new Date(base + i * 7 * 60_000).toISOString()
    const result = evaluate(items, preset.values)
    const id = `closure-signed-${String(i).padStart(3, '0')}`
    const run: Snapshot = {
      id,
      at,
      scenario: `闭馆场次 ${String(i).padStart(2, '0')} · ${preset.name}`,
      parameters: { ...preset.values },
      inputs: items.map(item => item.name + ' · ' + item.id),
      result,
    }
    runs.push(run)
    const signedAt = new Date(Date.parse(at) + 2 * 60_000).toISOString()
    handoffs.push({
      runId: id,
      at: signedAt,
      signer,
      signature: `第 ${i} 场复核签名`,
      note: `第 ${i} 场交接说明：${preset.name}下六块灯牌行差已复核，记录与签名留存。`,
    })
  }

  const originalAt = new Date(base + 64 * 7 * 60_000).toISOString()
  const originalPreset = scenarios[0]
  const originalRun: Snapshot = {
    id: 'closure-original-light',
    at: originalAt,
    scenario: ORIGINAL_LIGHT_SCENE,
    parameters: { ...originalPreset.values },
    inputs: items.map(item => item.name + ' · ' + item.id),
    result: evaluate(items, originalPreset.values),
  }
  runs.push(originalRun)

  if (signOriginal) {
    handoffs.push({
      runId: originalRun.id,
      at: new Date(Date.parse(originalAt) + 3 * 60_000).toISOString(),
      signer,
      signature: CLOSURE_WITNESS,
      note: CLOSURE_WITNESS,
    })
  }

  if (includeAction) {
    const actionPreset = scenarios[1]
    const actionRun: Snapshot = {
      id: 'closure-action-shutter',
      at: new Date(Date.parse(originalAt) + 6 * 60_000).toISOString(),
      scenario: ACTION_SHUTTER_SCENE,
      parameters: { ...actionPreset.values },
      inputs: items.map(item => item.name + ' · ' + item.id),
      result: evaluate(items, actionPreset.values),
    }
    runs.push(actionRun)
  }

  return { items, runs, handoffs, role: 'operator' }
}

/** 供浏览器控制台/自动化调用的幂等装载：直接写入存储键并返回状态。 */
export function installClosureFixture(options: ClosureFixtureOptions = {}): State {
  const state = buildClosureState(options)
  localStorage.setItem('xuzhe-77-led-flicker-capture:workspace:v1', JSON.stringify(state))
  return state
}
