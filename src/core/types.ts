export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = {
  runId: string
  at: string
  note: string
  /** 签发人身份（演示身份或姓名），旧数据可能没有该字段。 */
  signer?: string
  /** 签名用语，例如「闭馆见证」；缺省时以交接说明为准。 */
  signature?: string
}
/** 删除墓碑：并集合并时用于阻止被删实体从其他标签页的旧快照里复活。 */
export type Tombstones = { items?: string[] }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role; tombstones?: Tombstones }

/** 一次「按下演算」后给出的留存决定，供取景页即时反馈与性能复测读取。 */
export type RetentionKind = 'retained' | 'full' | 'invalid' | 'blocked'
export type RetentionDecision = {
  kind: RetentionKind
  title: string
  message: string
  at: string
  /** 决定做出时机内的演算场次总数。 */
  count: number
  capacity: number
  /** 本次六块灯牌 × 行数的纯演算耗时（毫秒）。 */
  elapsedMs: number
  runId?: string
  scene?: string
}
export type CaptureOutcome = {
  /** 非空时为可直接展示的错误文案（容量已满、权限、参数等）。 */
  error: string
  decision: RetentionDecision | null
  run?: Snapshot
  result?: Result
}
export type SignOutcome = { error: string; handoff?: Handoff }
