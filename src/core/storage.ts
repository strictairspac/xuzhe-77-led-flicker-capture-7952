import { meta } from './workspace'
import type { State } from './types'

export const STORAGE_KEY = meta.slug + ':workspace:v1'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 读取当前站点的工作区状态。
 * 保留 v1 存储键与顶层形状，使演练夹具（63 份已签场次 + 原灯位）和
 * 旧版本写入的数据都能被识别；字段缺失时按空集合兜底。
 */
export function readState(): State | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return undefined
    const data: unknown = JSON.parse(raw)
    if (!isRecord(data)) return undefined
    if (!Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return undefined
    if (!['operator', 'reviewer', 'reader'].includes(String(data.role))) return undefined
    return {
      items: data.items as State['items'],
      runs: data.runs as State['runs'],
      handoffs: data.handoffs as State['handoffs'],
      role: data.role as State['role'],
    }
  } catch {
    return undefined
  }
}

export function writeState(state: State): string {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 隐私模式等场景下忽略 */
  }
}
