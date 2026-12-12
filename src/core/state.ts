import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState, STORAGE_KEY } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { randomId } from './id'
import {
  MACHINE_CAPACITY,
  capacityFullMessage,
  machineSummary,
  retainedMessage,
} from './machine'
import type {
  CaptureOutcome,
  Handoff,
  Item,
  Parameters,
  Role,
  Result,
  SignOutcome,
  Snapshot,
  State,
} from './types'

function defaultState(): State {
  return { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator', tombstones: { items: [] } }
}

function timeOf(value: string | undefined): number {
  return value ? Date.parse(value) || 0 : 0
}

/** 按 id 合并集合；同 id 时前者（local）覆盖后者，新 id 全部保留。 */
function unionById<T extends { id: string }>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>()
  for (const row of remote) map.set(row.id, row)
  for (const row of local) map.set(row.id, row)
  return [...map.values()]
}

function unionRuns(local: Snapshot[], remote: Snapshot[]): Snapshot[] {
  return unionById(local, remote).sort((a, b) => timeOf(b.at) - timeOf(a.at))
}

/** 同一 runId 的签发只保留一份，时间更晚（或内容更全）的为准。 */
function unionHandoffs(local: Handoff[], remote: Handoff[]): Handoff[] {
  const map = new Map<string, Handoff>()
  const put = (handoff: Handoff) => {
    const existing = map.get(handoff.runId)
    if (!existing || timeOf(handoff.at) >= timeOf(existing.at)) map.set(handoff.runId, handoff)
  }
  for (const handoff of remote) put(handoff)
  for (const handoff of local) put(handoff)
  return [...map.values()].sort((a, b) => timeOf(b.at) - timeOf(a.at))
}

/**
 * 合并两份状态：场次/签发/记录按身份并集，保证两个标签页各自已经
 * 报成功的提交不会被另一个标签页的旧内存快照覆盖（丢失更新）。
 * 删除通过墓碑传播，被删 id 不会从并集里复活。
 * role 为标量，取 local（本次事务基于的最新角色）。
 */
function mergeStates(local: State, remote: State | undefined): State {
  if (!remote) return local
  const tombstonedItems = new Set<string>([
    ...(local.tombstones?.items ?? []),
    ...(remote.tombstones?.items ?? []),
  ])
  return {
    role: local.role,
    items: unionById(local.items, remote.items).filter(item => !tombstonedItems.has(item.id)),
    runs: unionRuns(local.runs, remote.runs),
    handoffs: unionHandoffs(local.handoffs, remote.handoffs),
    tombstones: { items: [...tombstonedItems] },
  }
}

export function createWorkspace() {
  let current: State = readState() ?? defaultState()
  const observers = new Set<() => void>()

  function notify() {
    for (const refresh of observers) refresh()
  }

  /**
   * 每次提交都以 localStorage 中的最新状态为基准做读-改-写，
   * 并在落盘前再合并一次并发写入，避免旧标签页整包覆盖。
   */
  function persist(next: State): string {
    const disk = readState()
    const merged = mergeStates(next, disk)
    const error = writeState(merged)
    if (!error) {
      current = merged
      notify()
    }
    return error
  }

  /** 以磁盘最新状态执行一次状态变换，返回写入错误（'' 表示成功）。 */
  function mutate(change: (latest: State) => State): string {
    const latest = readState() ?? current
    return persist(change(latest))
  }

  // 其他标签页写入后实时合并到本页，取景页与交接页因此保持同一本场次簿。
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
      if (event.key !== STORAGE_KEY) return
      const remote = readState()
      if (!remote) return
      current = mergeStates(remote, current)
      notify()
    })
  }

  /**
   * 执行逐行曝光演算并给出留存决定。
   * 无论机内是否已满，六块灯牌 × 取景行数的演算都会完成并把结果返回，
   * 让拍摄员在容量拒绝时仍能带走动作快门的曝光结论。
   */
  function capture(parameters: Parameters, scenario: string, selected: string[]): CaptureOutcome {
      const started = (globalThis.performance?.now?.() ?? Date.now())
      if (current.role === 'reader') {
        return { error: '访客仅可查看已有结论。', decision: null }
      }
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return { error: '请至少选择一条记录。', decision: null }
      const validationError = validateFields(controls, parameters)
      if (validationError) return { error: validationError, decision: null }

      let result: Result
      try {
        result = evaluate(items, parameters)
      } catch {
        return { error: '演算未完成，请检查当前输入和参数。', decision: null }
      }
      const elapsedMs = Math.max(0, Math.round(((globalThis.performance?.now?.() ?? Date.now()) - started) * 100) / 100)

      const latest = readState() ?? current
      const summary = machineSummary(latest)
      const scene = scenario.trim() || '本次演算'
      const at = new Date().toISOString()

      if (summary.full) {
        const message = capacityFullMessage(summary.total, scene)
        return {
          error: message,
          result,
          decision: {
            kind: 'full',
            title: '容量已满，本次演算拒绝留存',
            message,
            at,
            count: summary.total,
            capacity: MACHINE_CAPACITY,
            elapsedMs,
            scene,
          },
        }
      }

      const run: Snapshot = {
        id: randomId('run'),
        at,
        scenario: scene,
        parameters: { ...parameters },
        inputs: items.map(item => item.name + ' · ' + item.id),
        result,
      }
      const writeError = persist({ ...latest, runs: [run, ...latest.runs] })
      if (writeError) {
        return {
          error: writeError,
          result,
          decision: {
            kind: 'blocked',
            title: '本次演算未能写入机内',
            message: writeError,
            at,
            count: summary.total,
            capacity: MACHINE_CAPACITY,
            elapsedMs,
            scene,
            runId: run.id,
          },
        }
      }
      const count = current.runs.length
      return {
        error: '',
        run,
        result,
        decision: {
          kind: 'retained',
          title: '演算结果已留存为新场次',
          message: retainedMessage(count, scene),
          at,
          count,
          capacity: MACHINE_CAPACITY,
          elapsedMs,
          runId: run.id,
          scene,
        },
      }
  }

  /** 复核员为指定场次签发签名与交接说明；返回结构化结果供页面提示。 */
  function signWith(runId: string, note: string, signer = '复核员'): SignOutcome {
    if (current.role !== 'reviewer') return { error: '请切换到复核员后签发。' }
    const trimmed = note.trim()
    if (!trimmed) return { error: '请填写交接说明或签名用语。' }
    const latest = readState() ?? current
    const target = latest.runs.find(run => run.id === runId)
    if (!target) return { error: '这份演算记录已经不存在。' }
    const existing = latest.handoffs.find(handoff => handoff.runId === runId)
    if (existing) return { error: '这份记录已签发。', handoff: existing }

    const handoff: Handoff = {
      runId,
      at: new Date().toISOString(),
      note: trimmed,
      signer: signer.trim() || '复核员',
      signature: trimmed,
    }
    const writeError = persist({ ...latest, handoffs: [handoff, ...latest.handoffs] })
    if (writeError) return { error: writeError }
    return { error: '', handoff: current.handoffs.find(item => item.runId === runId) ?? handoff }
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => {
        observers.delete(refresh)
      }
    },
    /** 用外部构造好的完整状态（演练夹具/恢复）整体替换并持久化。 */
    install(next: State): string {
      const error = writeState(next)
      if (!error) {
        current = next
        notify()
      }
      return error
    },
    role(role: Role): string {
      return mutate(latest => ({ ...latest, role }))
    },
    save(source: Item): string {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) {
        const created = { ...item, id: randomId('item') }
        return mutate(latest => ({ ...latest, items: [...latest.items, created] }))
      }
      return mutate(latest => ({
        ...latest,
        items: latest.items.map(existing => (existing.id === item.id ? item : existing)),
      }))
    },
    remove(id: string): string {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return mutate(latest => ({
        ...latest,
        items: latest.items.filter(item => item.id !== id),
        tombstones: { items: [...new Set([...(latest.tombstones?.items ?? []), id])] },
      }))
    },
    capture,
    /** 兼容旧调用：只返回错误文案（'' 表示已留存）。 */
    run(parameters: Parameters, scenario: string, selected: string[]): string {
      return capture(parameters, scenario, selected).error
    },
    signWith,
    /** 兼容旧调用：只返回错误文案（'' 表示签发成功）。 */
    sign(runId: string, note: string): string {
      return signWith(runId, note).error
    },
  }
}

export const workspace = createWorkspace()
