import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  {"key": "frequency", "label": "亮度脉冲频率", "type": "number", "unit": "Hz", "min": 1, "max": 5000, "step": 0.1},
  {"key": "duty", "label": "高亮占比", "type": "number", "unit": "%", "min": 0, "max": 100, "step": 0.1},
  {"key": "low", "label": "低相亮度", "type": "number", "unit": "%", "min": 0, "max": 100, "step": 0.1},
  {"key": "scan", "label": "首末行起拍时间差", "type": "number", "unit": "ms", "min": 0, "max": 200, "step": 0.1},
  {"key": "phase", "label": "首行相位", "type": "number", "unit": "°", "min": 0, "max": 360, "step": 0.1},
]

export const seedRecords: Item[] = [
  {"id": "LF01", "name": "入口蓝白灯签", "group": "入口", "values": {"frequency": 100, "duty": 45, "low": 16, "scan": 12, "phase": 0}, "note": "第一行相位以上升沿为零。"},
  {"id": "LF02", "name": "边廊索引牌", "group": "过道", "values": {"frequency": 100, "duty": 60, "low": 26, "scan": 8, "phase": 45}, "note": "采样窗口覆盖大部分灯签高度。"},
  {"id": "LF03", "name": "西壁导读灯牌", "group": "过道", "values": {"frequency": 100, "duty": 35, "low": 40, "scan": 15, "phase": 100}, "note": "高亮相短，低亮相仍有背景光。"},
  {"id": "LF04", "name": "尾厅展名框", "group": "尾厅", "values": {"frequency": 100, "duty": 50, "low": 68, "scan": 11, "phase": 240}, "note": "调光幅度比入口弱。"},
  {"id": "LF05", "name": "恒亮指示块", "group": "尾厅", "values": {"frequency": 100, "duty": 100, "low": 22, "scan": 13, "phase": 203}, "note": "对照块高亮持续整周期。"},
  {"id": "LF06", "name": "低摆幅标题牌", "group": "入口", "values": {"frequency": 200, "duty": 25, "low": 94, "scan": 9, "phase": 68}, "note": "实测高低亮相只有约六个百分点差。"},
]
