# 静帧采集组·灯牌快门条纹复核

静帧采集组的 3 位展陈摄影员要记录展签灯牌屏面。旧流程凭取景器试快门，很难区分逐行扫描、亮相占比与灯牌工作频率。展务录入灯牌的亮度估值和取景读出跨度，拍摄员用逐行曝光结果决定补拍档。

## 业务模块

1. 采集台
2. 灯牌测项
3. 逐行曝光
4. 补拍交接

核心数据包括 灯牌脉冲模型、快门场景、补拍结果。

## 浏览器计算

将灯牌亮度拟合为周期性高低矩形波。对每一行的起止时间计算亮相累计时长差，再按亮相占比加权高低亮度。遍历首末行之间的取景行，使用最大、最小行亮度差作为条纹筛查指标。该模型用于比对快门与读出时间。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数和结果，已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 闭馆换灯：64 场离线机交接

离线机只收 64 份演算，每份对应一次取景（`src/core/machine.ts` 的 `MACHINE_CAPACITY`）。闭馆换灯场景的机内状态为：63 份已签名场次，加 1 份待复核的「闭馆前原灯位」；「动作快门」是争最后槽位的新场次。

- **补拍交接页（`/handoff`）的机场次簿**：顶部显示 `机内 N / 64 场`、已签名/待复核/剩余槽位统计与容量条；「最后一个位置」卡片直接点名尚未签名的「闭馆前原灯位」（明早原布光依据）和「动作快门」（下一站定曝光）。下方场次账本逐条列出每场的签名人、签名用语、交接说明与时间，点击任意场次可在右侧复核结果并签发；进入页面时自动定位到「闭馆前原灯位」。
- **容量当场拒绝**：机内场次达到 64 后，在「逐行曝光」页按下「积分逐行曝光」仍会完整计算六块灯牌 × 480 行（结果照常展示，供动作快门定曝光），但留存决定为 `容量已满`，当场提示并拒绝写入第 65 场；决定区带 `data-testid="retention-decision"`（`data-kind="full|retained|blocked"`）。原灯位签发成功后 64 场全部有签名，此时再存新场次同样被拒；刷新或重新打开交接页，「闭馆见证」签名仍可查到。
- **多页签并发不丢更新**：取景页与交接页可能同时开着。`src/core/state.ts` 每次提交都以 localStorage 最新状态为基准做读-改-写，落盘前再按 id 并集合并（场次按 id、签发按 runId 去重、记录带删除墓碑），并监听 `storage` 事件实时合并其他页签。因此签发与演算同时提交时，任一边已报成功的记录在重开后都会被认账，不会再出现「保存动作快门后刚签的说明被旧快照覆盖消失」。
- **性能口径**：动作快门预设（2 ms、480 行）对 6 块灯牌连拍 20 次，从按下演算到出现本次留存决定的端到端第 95 百分位远低于 500 ms（本机实测约 30–90 ms；纯积分演算约 0.1–1 ms）。
- **演练夹具与自动化钩子**：`src/domain/closure.ts` 用真实积分结果构造 63 份已签场次 + 原灯位（可加动作快门形成 65 场事故状态，或直接带「闭馆见证」）。浏览器控制台/自动化可用 `window.__closureFixture.buildClosureState({ includeAction })` 生成同形状数据写入 `xuzhe-77-led-flicker-capture:workspace:v1`，或用 `window.__workspace` 调用工作区 API；空交接页也提供「装入闭馆演练数据」入口。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18861。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 13:10 记录入口灯签的 100 Hz 亮度脉冲。
2. 输入边廊索引牌的 8 ms 逐行跨度。
3. 在全周期档复核每块灯牌的明暗差。
4. 切换动作快门 2 ms，查看需要补拍的灯牌。
5. 用缩短读出的方案检查行差是否减弱。
6. 保存可用快门、行亮度和补拍顺序。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  四个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「灯牌测项」的录入字段与初始样例
    controls.ts              「逐行曝光」的参数与对比方案
    analysis.ts              积分周期亮度在逐行快门中的曝光并测算亮度差
    closure.ts               闭馆换灯 64 场演练夹具（63 已签 + 原灯位/动作快门）
  pages/                     路由页面
    Overview.vue             「采集台」的示例图与当前进度
    Records.vue              「灯牌测项」的维护、检索和分组筛选
    Workbench.vue            「逐行曝光」的参数调整、选样、复核结果与留存决定
    Handoff.vue              「补拍交接」的机场次簿、容量、历史、签发与凭证下载
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照、身份、留存决定和墓碑类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算留存与交接签发（跨页签并集合并）
    storage.ts               站点隔离存储、样例装载与读写保护
    machine.ts               64 场容量、原灯位/动作快门场次识别与容量文案
    id.ts                    安全上下文降级的随机 id
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    exports.ts               创建和下载交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
    machine.css              机场次簿、容量条、场次账本与留存决定样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```
