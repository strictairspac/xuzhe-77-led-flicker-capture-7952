import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  {"key": "shutter", "label": "逐行快门时间", "type": "number", "unit": "ms", "min": 0.01, "max": 500, "step": 0.01},
  {"key": "readout", "label": "读出跨度乘数", "type": "number", "unit": "×", "min": 0, "max": 5, "step": 0.1},
  {"key": "rows", "label": "取景行数", "type": "number", "unit": "行", "min": 2, "max": 4096, "step": 1},
  {"key": "limit", "label": "允许峰谷变化", "type": "number", "unit": "百分点", "min": 0, "max": 100, "step": 0.1},
]

export const scenarios: Scenario[] = [
  {"name": "全周期取景", "description": "曝光 10 ms，核对所有灯牌在整周期积分下的行差。", "values": {"shutter": 10, "readout": 1, "rows": 480, "limit": 10}},
  {"name": "动作快门", "description": "曝光缩短为 2 ms，检查明暗条纹是否超过 10 个百分点。", "values": {"shutter": 2, "readout": 1, "rows": 480, "limit": 10}},
  {"name": "窄窗短读出", "description": "将首末行起拍时间差缩到原来的 20%，复核局部取景。", "values": {"shutter": 2, "readout": 0.2, "rows": 720, "limit": 10}},
]
