import type { Handoff, Snapshot, State } from './types'

/**
 * 离线机只收 64 份演算，每份对应一次取景（一个场次）。
 * 这是「闭馆换灯」交接场景的硬容量：第 65 份留存必须当场拒绝。
 */
export const MACHINE_CAPACITY = 64

/** 待复核的「闭馆前原灯位」场次名（旧灯已拆，明早原布光依据）。 */
export const ORIGINAL_LIGHT_SCENE = '闭馆前原灯位'
/** 摄影员带去下一站定曝光的「动作快门」场次名（与演算预设同名）。 */
export const ACTION_SHUTTER_SCENE = '动作快门'
/** 复核员在另一页给原灯位签下的见证用语。 */
export const CLOSURE_WITNESS = '闭馆见证'

export const CAPACITY_FULL_PHRASE = '容量已满'

/** 场次名匹配：兼容夹具里带前缀/后缀的命名（如「闭馆前原灯位·入口」）。 */
export function sceneMatches(name: string | undefined, target: string): boolean {
  if (!name) return false
  return name === target || name.includes(target)
}

export function findSceneRun(runs: Snapshot[], target: string): Snapshot | undefined {
  return runs.find(run => sceneMatches(run.scenario, target))
}

export function signedRunIds(handoffs: Handoff[]): Set<string> {
  return new Set(handoffs.map(handoff => handoff.runId))
}

export type MachineSummary = {
  capacity: number
  /** 机内演算场次总数（可能因旧版覆盖写入而出现 65 的溢位状态）。 */
  total: number
  /** 已有签名/交接凭证的场次数（按 runId 去重）。 */
  signed: number
  /** 还没有签名的待复核场次数。 */
  pending: number
  /** 尚未占用的槽位数（溢位时为 0）。 */
  free: number
  /** 场次总数已达容量上限，新场次必须拒绝留存。 */
  full: boolean
  /** 机内份数超过容量（事故遗留的 65 份状态）。 */
  over: boolean
  pendingRuns: Snapshot[]
  originalRun?: Snapshot
  actionRun?: Snapshot
}

export function machineSummary(state: State): MachineSummary {
  const signed = signedRunIds(state.handoffs)
  const pendingRuns = state.runs.filter(run => !signed.has(run.id))
  const total = state.runs.length
  return {
    capacity: MACHINE_CAPACITY,
    total,
    signed: signed.size,
    pending: pendingRuns.length,
    free: Math.max(0, MACHINE_CAPACITY - total),
    full: total >= MACHINE_CAPACITY,
    over: total > MACHINE_CAPACITY,
    pendingRuns,
    originalRun: findSceneRun(state.runs, ORIGINAL_LIGHT_SCENE),
    actionRun: findSceneRun(state.runs, ACTION_SHUTTER_SCENE),
  }
}

/** 容量已满时给拍摄员的当场答复，必须包含「容量已满」和 64 两个关键信息。 */
export function capacityFullMessage(total: number, scene?: string): string {
  const target = scene && scene.trim() ? `「${scene.trim()}」` : '新场次'
  const overflow = total > MACHINE_CAPACITY ? `机内已有 ${total} 场（超出 ${total - MACHINE_CAPACITY} 场）` : `机内已有 ${total} 场`
  return `${CAPACITY_FULL_PHRASE}：离线机只收 ${MACHINE_CAPACITY} 份演算，每份对应一次取景，${overflow}。${target}不能再留存为新场次，本次演算结果仍在取景页显示，可凭结果去下一站定曝光；请在补拍交接页核对最后槽位并完成签发。`
}

export function retainedMessage(count: number, scene?: string): string {
  const target = scene && scene.trim() ? `「${scene.trim()}」` : '本次演算'
  if (count >= MACHINE_CAPACITY) {
    return `${target}已留存为第 ${count} / ${MACHINE_CAPACITY} 场，离线机槽位已全部占用。`
  }
  return `${target}已留存为第 ${count} / ${MACHINE_CAPACITY} 场，剩余 ${MACHINE_CAPACITY - count} 个槽位。`
}
