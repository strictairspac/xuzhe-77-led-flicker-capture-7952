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
  pages/                     路由页面
    Overview.vue             「采集台」的示例图与当前进度
    Records.vue              「灯牌测项」的维护、检索和分组筛选
    Workbench.vue            「逐行曝光」的参数调整、选样与复核结果
    Handoff.vue              「补拍交接」的历史、签发与凭证下载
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
    types.ts                 录入记录、计算结果、快照和身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算与交接签发
    storage.ts               站点隔离存储、样例装载与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    exports.ts               创建和下载交接 JSON
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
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
