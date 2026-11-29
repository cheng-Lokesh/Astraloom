# 产品交付状态账本

更新日期：2026-11-15
仓库：`C:\Users\clf04\Documents\AI推演\Astraloom-stage2`

本文记录 2026 年 11 月 15 日当时的工程路线和验收证据。当前产品定义请先读[产品总纲](../PRODUCT.md)。下列阶段按当时口径保留，功能状态须结合后续实测判断。

## 九阶段状态

| 阶段 | 目标 | 状态 |
|---|---|---|
| 1. 正式沙盘闭环 | 把 Seed、People、Agent、Graph、Track A、Result、History 和 Feedback 接成可恢复的正式账户链。 | 未证明完成。存在正式运行候选代码；本轮没有验证真实 Auth、数据库/RLS、重新登录历史、持久化 Feedback 或完整校准旅程。 |
| 2. “我的沙盘”产品壳 | 首页和导航表达个人数字生命沙盘，并如实呈现当前链、运行、历史和下一步。 | 部分界面/投影候选存在；新用户完整产品旅程及跨设备账户行为未证明。 |
| 3. 完整数字生命建模 | 持续维护可查看、可纠正的 Reality、人物、Agent、关系、资源、限制、假设和 World 模型。 | 14 维档案、声明动作和策略化 World 等局部候选存在；完整模型持续更新与历史不变性旅程未证明。 |
| 4. Track A 近程推演 | 完成 30/90 天多 Agent 运行、事件、路径、证据和可控状态转移。 | 受控动作/关系回应候选存在；完整运行、真实账户接通及用户旅程未证明。 |
| 5. 历史、复盘与校准 | 保存多个不可变 Run，录入现实结果，并让校正只影响下一轮。 | Outcome、纠错和下一 Run 使用候选存在；长期真实复盘与可验证统计校准未完成。 |
| 6. Track B 长期人生气候 | 提供 1/3/5 年、低确定性、粗粒度的长期结构路径比较。 | B1/B2 局部候选存在；完整 Track B 产品与最终验收未证明。 |
| 7. Agent 生态与 What-if Fork | 建立持续记忆、观察/反思、NPC 状态变化、平行路径及可比较 Fork。 | 受控 proposal/transition 能力存在；NPC 自主性、长期 Memory、Fork 全链路未交付。 |
| 8. 安全、隐私、质量与商业支持 | 完成跨用户安全、数据权利、可靠运行、成本、支付和运营能力。 | 局部安全合同与实现存在；数据导出/删除、完整 Ops/商业运行和全量真实验收未完成。 |
| 9. 封闭 Beta、Launch 与最终验收 | 验证真实用户回访、成本、运行、隐私和发布/回滚能力，并独立完成整体验收。 | 未证明启动封闭 Beta、Launch 或最终独立整体验收。 |

## 当前可见实现与证据边界

- 关系回应仍是 `formal-default-planner-v2` 的局部候选：同路径的用户请求之后，NPC 的消极回应只影响该路径首个实际选中的资源分配；基础调整 5%，另有独立确认的 Symbolic 假设时合计最多 10%。本地观察值为 `1 → 0.9`；Symbolic 关闭为 `0.95`，开启为 `0.9`；积极/中性回应不降额。它不改变核心 RNG/抽样身份，但会改变因果事件链，不能据此宣称 Track A 或 Destiny 完成。
- 有关候选的源文件边界见[数字生命规则模型](../src/lib/digital-life/model.ts)、[关系回应授权与解析](../src/lib/formal-planning/relationship-response.ts)、[受控 proposal](../src/lib/formal-planning/proposals.ts)、[安全结果投影](../src/lib/formal-planning/projection.ts)和[结果界面](../src/app/app/simulation/result/frozen-relationship-response.tsx)。相关局部测试包括[关系回应测试](../src/lib/formal-planning/relationship-response.test.ts)、[规划投影测试](../src/lib/formal-planning/projection.test.ts)与[结果组件测试](../src/app/app/simulation/result/frozen-relationship-response.test.ts)。这些是本地代码/合成样本证据，不是已部署或真实账户验收。
- 最近 main/variant 空 trace 的 P1 修复记录：5 项定向测试失败 0，另有实际 Node 探针退出码 0。样本中 main 的三个关系 sample 正常；child 有 9 条 commitment，3 条空 trace 不含主路径关系摘要；将被篡改的 child `activePathKey` 改为 `main` 后，投影会拒绝。该窄证据只支持对应 trace/投影边界，不构成整个规划路径或安全验收。证据见[关系回应运行时专项测试](../src/lib/formal-sandbox/relationship-response.runtime.test.ts)及[规划投影](../src/lib/formal-planning/projection.ts)。
- 2026-10-13 上一批 UI 静态检查覆盖 2 个文件、9 项测试、失败 0；Root 确认 V2 Core 未改变。另有 safe DTO/JSON round-trip、源码检查及 375px 合成 UI 检查。均未验证真实 Auth、RLS、数据库写入或真实用户浏览器旅程。
- 2026-10-13 历史交付快照：提交 `ac491b87a5dcc98ecaea1d1a3584f51dca0694cc` 限定 11 个路径（7 code、3 docs、1 ledger），当时已对 current dev ref 非强制推送，退出码 0；live `ls-remote` 确认远端同为该提交，HEAD/upstream 为 `0/0`，index 为空。Root 在精确 `ac491` HEAD 上隔离 Webpack build 退出码 0、输出 110 pages；production preview `52340`（session `82866`）在 215ms 内 ready。HTTP：首页 200；无效和有效 revision 均为 200 且 `no-store`；未配置时 new correction 的 null client 安全返回 500 且 `no-store`。这些是历史构建/预览证据，不证明 Auth 通过或真实数据库读取；其后功能提交 `0a134be37f72e7767cccd669760dea08ea9c203f` 与文档专用提交 `61947053e4570abe4103cdd9b8308fbcd2ec76fe` 已依次替代该远端点。`ac491` 不代表当前远端或当前 HEAD，也不是本批 current-model-draft 新候选的 build/push 证据。
- 关系回应前向迁移 `20261007153523` 已形成独立 SQL 源码闭环候选，不是数据库 PASS。为保证全新安装能继续到达该前向迁移，仅对旧 `20261007143918` 的一行括号优先级作修正，没有整体重写旧迁移；V2 Core 未改变。SQL 尚未执行数据库。2026-10-13 Docker engine pipe 实时检查为 `False`，因此没有数据库/RLS/持久化验收结论。
- 模型规则来源新接口由 RED `111d43b` 推进至 GREEN `bf115bf8c483af47978ff48d9ae92867556a5000`，已随 `5641c0dc044ea395dc1ac4df25ba3f3ea0e395f1` 推送。实现 helper 的 46 项测试失败 0；4 个文件的 66 项相关回归失败 0，lint 和 TypeScript 检查退出码均为 0。独立复核的 46 项测试失败 0，SDK JSON selector/source/no-confirm/reset 检查未发现新 P1；这些仍是定向证据，不是 DB/RLS 验收。
- 模型规则修订 UI 候选已随 `ac491` 提交并推送：Result 可进入 Start 修订分支，载入服务端草稿、逐项确认，再经 typed Run POST 运行；实际 Core 消费修订规则并生成受控 Event。4 个文件 12 项测试失败 0，lint/TypeScript 退出码均为 0；375px 实际 DOM 中资源量由 `1` 变为 `2`，unknown 请求的 body/key 完全相同。独立 high 窄审查的 7 项命名测试失败 0、未发现 P1。该 UI 不在旧 `5641c0d` build 中，上方精确 `ac491` build 已覆盖；这些证据仍不代表真实 Auth/DB/RLS 或九阶段验收。见[修订测试证据](testing/formal-model-rule-revision.tdd.md)。
- 修订请求的组件 ref 恢复保护保留完整旧 body/key，覆盖组件内 props/来源变化及未知提交响应；整页刷新、退出页面或跨设备后的持久请求恢复尚未证明。当前 source/DOM/实际 Core/合成传输只支持功能候选，未证明 Auth、RLS、真实数据库 JSON-path 读取、原子写入、真实历史保留或 full Fork。实际 RED 行为、未先提交 RED 的限制及精确验证命令见 [修订测试证据](testing/formal-model-rule-revision.tdd.md)。
- `current_model_draft_backend` 本批功能候选已进入功能提交 `0a134be37f72e7767cccd669760dea08ea9c203f`。Root 在该精确功能 HEAD 上执行 Webpack build，exit 0、111 pages；production-mode preview 在 `52340` 端口启动，359ms Ready。首页返回 200；`model_draft=current` 与 invalid 入口均返回 200、`no-store`。未配置 Supabase 时 draft API 返回 500、`no-store`，这只是配置缺失时的 fail-closed 行为，不是 Auth 或数据库验收。Worker 对当前 dev ref 执行精确、非强制 push，exit 0；live `ls-remote` 确认远端同为 `0a134be…`。当时 HEAD/upstream 为 `0/0`、index 为空。上述是功能提交的 build/preview/push 证据；之后的文档专用提交不改变该功能源码，不据此声称其自身已重新构建。

## Current digital-life model draft candidate (2026-10-13)

本批候选在页面显示账户当前模型草稿；支持读取、保存未确认规则、按账户全局 revision 追加、识别 source 是否 stale，并在保存回执后重新读取当前 source。旧 source 的标签与规则只读保留，不按新顺序重新绑定。未知 Save/Run 结果在挂载中的组件引用里保留原请求 body/key 供重试；整页刷新与跨设备恢复未证明。保存本身不创建 Run，也不授权预算或策略。

本批验证时的 RED 基线为 `5ff6fbb4fc9775556ec6f10d635321c3b2fd5df7`，后续 GREEN 功能候选已由功能提交 `0a134be37f72e7767cccd669760dea08ea9c203f` 固定；Root 已在该功能提交上验证 build、preview 和非强制 push，具体结果见上方。此记录描述功能提交验证点，不把后续文档专用提交误记为功能 HEAD。当时的前一历史交付基线是远端 `ac491`；之后功能提交 `0a134be` 已接替其功能基线，文档专用提交 `61947053e4570abe4103cdd9b8308fbcd2ec76fe` 再更新账本，不改变 `0a134be` 的功能源码，也不构成本批完整规则纠正的 build/push 证据。

候选验证记录：backend producer 的两文件定向命令为 `npx vitest run src/lib/digital-life/model-draft.test.ts src/lib/digital-life/model-draft-runtime.test.ts --reporter=verbose`，15 tests PASS，exit 0；independent reviewer 以 `npm test -- src/lib/digital-life/model-draft.test.ts src/lib/digital-life/model-draft-runtime.test.ts` 重跑，15 tests PASS，exit 0。producer 报告 `npx tsc --noEmit` 与本批五路径 ESLint 命令均 exit 0。375px synthetic browser harness exit 0，review scope 内没有可复现 P1。SQL source-parity assertions 的源码哈希为 `B099A7DBCF9F0D303204AE1B17C43CF2CB5A7F44BEAAC508D1405AB64B5AA080`；这是源码识别信息，不代表迁移执行。更完整的命令、RED/GREEN 顺序和范围见[本批 TDD 记录](testing/current-model-draft.tdd.md)。

迁移和新增 pgTAP 案例尚未在数据库执行。Auth/RLS、owner isolation、append-only/CAS 并发、真实跨设备持久化仍 pending。V2 Core 未改变；本批不构成九阶段 PASS、阶段推进或最终独立验收。功能提交的 build/preview/push 已有上述限定证据；文档专用提交只包含本账本，不改变功能源码，也未单独重跑 build。

## Complete current-model rule correction candidate (2026-10-15)

本批扩展当前模型草稿的规则编辑：用户可新增、编辑、显式删除四类现有 typed action；最多维护两个已有平行自我策略，策略在自身路径具备行动后才能保存。同一挂载编辑会话内，行动 key 删除后不复用；整页刷新或新会话后的 key 重用边界尚未证明。前置关系保持同路径、无环并按拓扑顺序整理。删除前显示完整后继行动/策略级联并要求显式确认。信息请求对象限于现有 Graph 中与本人 core 相连的 NPC/group；NPC 回应须显式选择 NPC actor 与其现有锁定关系 edge。改变请求对象不会自动搬移旧 actor/edge；必须显式修复或删除无效规则。此能力不修改 Graph 权重或推断第三方心理。

每次规则变更撤销自身、传递后继及相关策略、预算、Symbolic、outcome 权限的确认；Save 仅存储所有 confirmation=false 的规则，Run 需要全新确认。未知 Save/Run 回执锁定编辑和来源刷新，直到原 body/key 完整重放。新规则能够进入现有 Core typed transition：新增 `amount=2` 的资源分配产生受控 Event；级联删除其前置 NPC 回应规则后，新 bundle 不再包含该回应及下游分配 Event，旧 bundle JSON 保持一致。

本批 GREEN 局部证据：logic helper/runtime 2 files、11 tests PASS；375×812 实际 Chrome 检查渲染真实 React 与 typed browser client，使用 mock HTTP；UI 单文件 3 tests PASS；五文件 19 tests 定向回归 PASS；TypeScript、scoped ESLint exit 0。独立窄审查于 2026-10-15 22:16:10 用时 14.57s，3 files、14 tests PASS、exit 0，未发现可复现 P1。Root 于 23:02:58 以同一 3-target 命令复跑，耗时 21.26s，3 files、14 tests PASS、exit 0。功能已进入 9-path 提交 `d22f89ca3454ee4377655043db4786878db0c484`：精确 HEAD 的隔离 clean Webpack build 为 111/111 pages、exit 0；production preview Ready 321ms；push exit 0 且 live origin 同 SHA、upstream `0/0`、index 空。mock HTTP 不是真实账户验收；未验证 DB/RLS/owner isolation/CAS/跨设备或生产 CSS/页面视觉，也未跑完整 suite。本账本/TDD 的后续文档更新不改变已 build 的功能代码，也不另称 build；本候选仍非完整验收。详细命令与 HTTP 结果见[本批 TDD](testing/complete-model-rules.tdd.md)。

V2 Core、API 与 SQL 合同无变化。九阶段仍均未获正式完成裁决；本候选不代表完整 Fork，也不推进阶段 PASS。

## Environment-condition rules v2 candidate (2026-10-15)

本地候选为环境条件建模与受控事件链。已有 v1 草稿保持 v1，已有 v2 草稿保持
v2；新建未保存草稿可按读取到的 source version 初始化，`signature_v2` 可用时
包括 v2。显式 `GET ...?prepare_version=v2` 另外返回独立、只读的
`preparedSourceContext`，不静默升级已保存草稿；POST 拒绝 query。v1 签名/上下文
及既有 draft/receipt/hash 行为不变；新版本使用独立 `signature_v2`。Save 所有
确认均为 false，Run 需要新确认；未知请求保持原 body/key，真 stale 只允许从
当前 source 建立空草稿，不搬运旧 ordinal。

每 path 最多一个环境条件，占用原有行动名额：30 天为 3，90 天为 6。Reality
原值与不同的替代模拟假设分开表达，不做心理推断。只有实际 selected
condition Event 才触发同 path 的后继 `after_rule` Event。结果按 sample/path
独立区分 `selected`、`not_selected`、`not_triggered`、`not_reached`；候选提前
结束可以未到达，不承诺定时触发。V2 Core、Reality、Graph、RNG 均未修改。

本批功能已固定为提交 `b5b9df35a0e77e8190ce641d12995c55f8e02ef8`
（30 paths，+1173/-65，不含本账本与其他 4 份文档）。四项独立审查发现均已
按窄范围关闭：SQL 变量 ID helper source parity 6/6；UI 两项边界修复通过独立
7 tests；backend Event envelope 绑定修复独立 6 PASS、5 filtered。此前的 RED、
GREEN 与命令证据见[环境条件 TDD 记录](testing/environment-conditions.tdd.md)。
隔离 clean build `npm.cmd run build -- --webpack` 已在固定功能 SHA 上 exit 0
（session 22390；compile 29.0s、TS 52s、111/111 pages 6.4s）；production
preview 在 `127.0.0.1:52340`（session 74224）于 407ms Ready。HTTP：首页 200，
缓存为 `s-maxage`（不是 `no-store`）；`/app/start?model_draft=current` 与无效
入口均为 200、`no-store`。未配置 Supabase 时
`GET /api/sandbox/model-draft?prepare_version=v2` 返回 500、`no-store`，仅证明
缺配置时 fail-closed，不是 Auth/DB 验收。功能提交已精确 push：exit 0，live
origin current dev ref 为 `b5b9df35a0e77e8190ce641d12995c55f8e02ef8`，
upstream `0/0`、index 空。之后的 5-path 文档专用提交不改变该 build 对应的
功能代码，也不单独重跑 build。pgTAP 56 条未在数据库运行。真实
Auth/RLS、DB/CAS、全量 suite、生产 CSS 视觉与九阶段验收仍 pending。本候选
不是阶段 PASS；文档专用提交也不会改变已固定的功能源码。

## Profile 更新后的模型显式核对与延续候选（2026-10-16）

本批提供一个显式继续旧模型的只读准备入口：Profile revision 严格递增，
且提交 Seed、锁定 Graph、Agent 快照、参与者顺序和关系顺序均保持同一链时，
用户可逐条重新选择当前资源/环境变量，或解除承诺的旧 Profile 条目关联，
之后保存为新的未确认草稿并逐项重新确认再创建新 Run。规则不会按旧序号或
名称自动重绑；旧 Run 与旧草稿保持不可变。Career/职业仍可作为领域输入，
不作为最新持续个人数字生命沙盘路线的最终产品边界。V2 Core、SQL/schema、
source-version 和历史数据均未修改。

本批可核验 RED：backend checkpoint `5f516f4` 的两文件定向运行有 22 tests，
11 项业务断言失败、11 项通过，exit 1；纯函数 apply 的 9 项预期行为在
fail-closed stub 上失败（该 RED 是 runtime-stage/stub 状态，没有单独的 Git
checkpoint）。375px React/typed-client/mock-HTTP UI 起始 checkpoint 因缺少核对
CTA 有 1 项业务失败。Profile 保存后入口集成曾有 2 项失败、5 项通过；这两项已
修复。另一个已提交 UI-only RED checkpoint `e1448c4` 发现删除平行自我最后一项
self action 时缺少完整策略 cascade preview，随后已修复。

backend 当前候选证据：5 个定向测试文件共 72 tests PASS、exit 0；9 路径
scoped ESLint exit 0、无 warnings。修复 helper 无用解构后，纯函数 18 tests
PASS、exit 0。范围包括 API 路由、apply helper、受控 Run runtime 及旧 model-draft/
rule-operation 回归。实际 runtime 样本中，旧 8 小时资源与旧请求 JSON 保持不变；
更新资料后新增的 ordinal 1“休息时间”余额 4 未被旧规则消费，用户重选 ordinal
2“可投入时间”并投入 2 后余额从 6 到 4，Event 依赖链保持有效。

UI 最终聚焦命令为：

    npx vitest run src/components/formal-sandbox/model-reconciliation-ui.test.ts src/components/formal-sandbox/model-rule-draft-operations.test.ts src/components/formal-sandbox/current-model-draft.test.ts src/app/app/reality-profile/reality-profile-client.test.ts

4 files、18 tests PASS、exit 0；8-path scoped ESLint 和 `git diff --check` 均
exit 0。
375px 实际 React/typed-client/mock-HTTP 检查覆盖成功保存 Profile 后才显示
“核对并继续调整行动模型”入口，保存失败/未完成时不显示；Dashboard stale 文案
区分 Profile 更新可延续与人物/关系变化需重新配置。核对期间 source 再变化会被
第二次 prepare 拒绝，409 scope-change 保持只读且不 Save/Run；删除最后一个平行
self action 会预览策略 cascade，取消不改草稿，删除 main 前置会列出三条后继。

独立 reviewer 串行重跑 API/apply/runtime/最终 UI/旧 operations 五个目标，5 targets、
52 tests PASS、exit 0、18.35 秒；未改文件，未发现该审查范围内可复现的 P1/P2。
上述均为局部 functional candidate 证据，不是数据库或账户验收。

Root 在精确功能提交 `ed978e3e1efd0c22e0d10f32d9e362862b7e6fe9`（17 paths，
`+518/-73`）的隔离 clean detached worktree 执行 `npm.cmd run build -- --webpack`，
exit 0：compile 29.4 秒、TypeScript 50 秒、111/111 pages 用时 6.3 秒。生产预览
session `46823` 于 `127.0.0.1:52340` 启动，405ms Ready；旧 session `74224` 已停止，
并在 checkout 前确认 listener 为 0。该 SHA 上 `/` 返回 200、`s-maxage`；当前与无效
model-draft 入口均返回 200、`no-store`；`/app/reality-profile` 返回 200、
`s-maxage`。reconciliation GET 在缺少 Supabase 配置时返回 500、`no-store`，只证明
null-client fail-closed，不是 Auth、数据库或 RLS 通过。Gitworker 对当前 dev ref
精确 SHA 非强制 push，exit 0；live origin ref 与该 SHA 一致，upstream ahead/behind
为 `0/0`、index 为空。未 push main、未建 PR、未 deploy。此 build/preview 对应功能 SHA；
本批后续 docs-only 编辑不改变其功能源码，也未单独重跑 build。

GET preparation 为两次只读检查，不是原子 snapshot。当前 Docker/DB 不可用，
没有本批 DB/Auth/RLS/pgTAP/CAS 并发或跨设备证据；不得将代码测试、build、preview
或 push 记为数据库、账户或阶段 PASS。详细合同、RED/GREEN 边界和后续门禁见
[模型核对 TDD 记录](testing/model-reconciliation.tdd.md)。

## World guard v3 条件规则候选（2026-10-19）

本批合同新增资源余额和声明环境值条件。行动必须同时满足既有模拟周期/
前置行动与单个可选 guard；guard 仅限本人 main 或本人 variant 自身策略路径。
共享候选管线的顺序为 explicit → declared rate → 已授权 planner。实际 Core
选择与事件回放为唯一观察依据；分 path/sample/tick 显示条件和事件，没有
虚构等待、未发生的事件、概率或预报。V3 规则/模型/草稿版本为
`digital-life-rules-v3` / `digital-life-model-v3` /
`digital-life-model-draft-v3`；旧 V1/V2 留在原协议。源上下文仍为 V2、
使用 `signature_v2`；Run bundle/runtime/writer 使用旧版号，未新增 raw
bundle key；策略 adapter 标为 `digital-life-adapter-v3`。

当前只记录候选与 RED，不是功能交付。RED 历史节点：`48fe8ff` 是四个目标
文件的初始业务 RED checkpoint；`fc29af3` 覆盖 V3 修订运行的无行动恢复；
`b32a0f5` 覆盖 guard 描述溢出与瞬态 Event 矛盾；`ec1cd7b` 覆盖已有受
guard 草稿追加行动；`23f2da9` 覆盖回放时初始资源控制权被重绑定。已提交 SQL
owner RED checkpoint 为 `dc4865c0f24c9684448bdcbfc5d97710a0f5d002`，
定向 SQL 文件结果为 2 failed / 11 passed。另有 backend
review-authority 重现为 1 failed / 8 skipped，归属已有 checkpoint
`23f2da9`。这些都是失败/待修复证据；不能当成功能测试通过。没有从
checkpoint 名称推算缺失的测试数或命令结果。

另一次修改前的 11-parameter exploratory RED 运行 exit 1，报告 10 failed /
1 passed / 9 skipped；其中 9 项对应业务缺口，1 项前提错误（Core 会拒绝
initial revision）后已删除。provenance 在这之前已能正确拒绝该篡改并通过。
该 RED 没有独立 checkpoint，不绑定额外 SHA。最终保留的 10 项防回归 case
属于 Root 报告的 19/19 GREEN review-target 结果。

之后 Root 报告 initial-World authority helper 的 producer review-target
结果为 19/19 GREEN，其中包括原 controller RED 及 10 项 initial-World
结构/来源防篡改 case；shared initial-World builder 与纯
`correction-contracts` schema 抽取已完成，抽取后的 schema 与旧 schema
字面等价。SQL producer 另报告完整 source-boundary helper 与 planner-v1
精确 Event envelope 已实现，sourcechecks 13/13 GREEN。独立只读复核未发现
targeted repair 遗留 P1/P2；独立命令
`npx vitest run src/lib/digital-life/world-guards-review.test.ts src/lib/formal-sandbox/world-guards.runtime.test.ts --reporter=verbose`
为 2 files / 30 tests PASS，exit 0，60.11 秒。SQL 源测试命令
`npx vitest run src/lib/digital-life/world-guards-sql.test.ts src/lib/digital-life/environment-sql.test.ts --reporter=verbose`
为 2 files / 22 tests PASS，exit 0；Root UI 命令
`npx.cmd vitest run src/components/formal-sandbox/world-guards-ui.test.ts src/components/formal-sandbox/world-guards-revision-recovery.test.ts`
为 2 files / 7 tests PASS，exit 0，20.80 秒（session 63034）。SQL test
scoped ESLint `npx eslint src/lib/digital-life/world-guards-sql.test.ts`
exit 0。最终 `npx tsc --noEmit --incremental false` 与七个改动
TypeScript 文件的 scoped ESLint 均 exit 0；测试 freeze 已完成。旧 runtime
增强证据还包括 15 PASS / 4 skipped 和 main/variant JSON 1 PASS / 10
skipped。修复前七文件 runtime 曾有 63 PASS / 1 JSON 兼容失败，该项后来
定向 GREEN，但不能宣称七文件整体最终全绿。SQL specimen 由实际 TS helper
重建且 deep-equal；pgTAP source fixture 按 frozen source 重建，8 类负向与
gate-off 0-row 检查仅有源码证据，未在 PostgreSQL 执行。Root 报告 Core 无
tracked changes。功能/source 测试证据为 READY，但不是阶段 PASS。`wholeTSC52500
exit 0` 早于 authority 修复，不代表当前候选。其后 feature commit
`436feec5a68fb958183f82f8cd1bf523ecc2a9d1`（43 files，`+3195/-418`，未推送）
的 exact clean build `npm.cmd run build -- --webpack` 在 session 81560 exit 1。
trace 为 browser `client.ts` value-import `guard-observations`，继而到
`trajectory-result-validation`、Core IDs 与 browser 不支持的 Node
`crypto`。实际 `client-import-boundary.test.ts` 的 RED checkpoint
`41dab6e919cb224c943c8d47f0270359c648fff4` 为 1 failed、exit 1。最小修复抽出
pure `guard-observation-contracts` schema/type；server 原
`guard-observations` 保持 re-export，client 改用 pure import，不改 DTO、replay
body、Core 或 Webpack。修复后同一测试 1 PASS、exit 0，且独立复跑 1 PASS、exit
0；schema/types 与 replay body 机械字面相同，四文件 lint exit 0。GREEN fix
commit `8954226836b53bb59074efe89324e6bf0e8e4add` 仅含 3 个生产路径
（`+15/-10`）。Root 在 exact `895422` clean checkout 执行
`npm.cmd run build -- --webpack`（session 56471）exit 0：compile 25.7 秒、TS
43 秒、111/111 pages 用时 4.2 秒。精确功能 SHA 以
`npm.cmd run start` 在 `127.0.0.1:52340` 启动（session 56679），253ms Ready。
HTTP smoke：`/` 200 `s-maxage`；`/app/start?model_draft=current`
与 invalid model-draft 路径均 200 `no-store`；
`/app/simulation/result?run_id=60000000-0000-4000-8000-000000000001` 200
`s-maxage`。`GET /api/sandbox/model-draft?prepare_version=v3` 为 500
`no-store`，原因是环境未配置 Supabase；这是 fail-closed 配置行为，不是
Auth 或 DB 验收。Git worker 对 current dev ref 非强制 push exact `895422`，
exit 0；live origin=HEAD=upstream=`895422`，divergence 0/0，index 空。未推至
main、无 PR、未部署。功能代码已交付开发分支，但不等同上线、真实账户验收或
阶段 PASS。随后 docs-only commit 不改变已 build 的 feature source，不另做
功能 build。`436feec` 的首次构建失败仍保留为历史；不可将它与修复后结果混为一谈。迁移
`20261015164144_observable_world_guards_v3.sql` 已存在于源码，但数据库当前
不可用，未执行数据库 compile/migration/pgTAP。当前没有本批完整
suite/coverage、advisors/Auth/RLS、真实账户或 Stage PASS；409 no-eligible
仅指某条路径三个样本的选中 Core Event 总数均为
零；已产生 Event 后的合法提前结束仍可保存，不作为该错误条件。
本记录为文档状态，不构成自我审查或独立验收结论。

TDD checkpoint 与剩余 gate 见[World guard v3 TDD 记录](testing/world-guards.tdd.md)。

## 尚未验证的交付门槛

真实账户端到端链、数据库/RLS 与匿名隔离、跨设备恢复、长期反馈校准、完整 Destiny 作用模型、NPC 长期记忆和 Fork、统计回测、导出/删除、运营/支付、封闭 Beta、Launch 及最终独立总验收均未由本账本确认。局部源码、单元测试、合成视口、静态检查或历史构建成功不替代这些门槛。

目前无需用户执行命令行或数据库操作。

## Track A life timeline candidate (2026-10-19)

The timeline projection and UI are now present in feature GREEN commit
`d04f15e088500bb22f089e85f89404ec13277a1e` (8 paths, +508/-12), pushed to
the development branch. Historical RED checkpoints remain evidence of earlier
failures, not current status: backend checkpoint
`fcfdf07fcfa72b95ac8d7b42866df7333c551e03` had 9 failed / 1 passed, and the
UI RED at `032ec859dca65be56450fa7c55e497feed548c42` was one SSR assertion
failure for the missing timeline. The exact UI invocation was not recorded.

Producer evidence: the earlier three-file focused run had 63 PASS, exit 0, in
38.72 seconds, before optional `ruleKeys` were added; it is not a final rerun
of the expanded matrix. The rule-key case first had 1 failed / 20 skipped,
then 1 PASS / 20 skipped, exit 0, in 7.62 seconds. Final TypeScript check
session 61073 and owned five-file ESLint both exited 0. The final UI run was
3/3 PASS, exit 0, 7.89 seconds (job 78053), exercising runtime projection,
JSON, typed client, and React through mock HTTP. Independent review passed two
filtered subsets: 10 PASS / 12 filtered backend/boundary cases and 2 PASS /
22 filtered timeline/UI cases. These are 12 selected checks, not full-matrix
or full-suite evidence; no unresolved targeted P1/P2 was reported.

The exact `d04` clean isolated build passed:
`npm.cmd run build -- --webpack`, session 10835, exit 0 (compile 17.5s,
TypeScript 25.9s, 111 pages in 3.7s). The resulting Next server started on
`127.0.0.1:52340` (session 71254, Ready in 224ms). HTTP checks returned 200
with `s-maxage` for `/` and the Result page. `/app/start?model_draft=current`
and `/app/archive` each returned 200 `no-store`.
The read-only Result API returned 500
`no-store` because Supabase configuration was absent; this confirms only
fail-closed behavior, not Auth or database access.

Final Playwright production-page QA passed 1/1, exit 0, in 6.30s using the
actual production Next page, four production CSS files, and a mock read-only
Result API. At 375px and 1280px there was no horizontal overflow; the path and
sample controls reset details correctly and the rule explanation rendered.
The check observed a 44px select control, zero writes, zero browser errors, and
zero cookies. Screenshots are
[`production-css-mobile.png`](../output/playwright/life-timeline/production-css-mobile.png)
and
[`production-css-desktop.png`](../output/playwright/life-timeline/production-css-desktop.png).
The earlier synthetic CSS/globals inspection that found no production asset
is retained as historical context and is superseded by this production-CSS
check; this remains mock-page UI evidence, not real-account acceptance.

Git worker confirmed a normal push of exact `d04` exited 0; live
`origin=HEAD=upstream=d04f15e088500bb22f089e85f89404ec13277a1e`, divergence
0/0, and the index is empty. This is the development branch only: no main
branch update, PR, or deployment is claimed. No database, full-suite/coverage,
Auth/RLS, real-account, or stage-level PASS is claimed. See the
[life timeline TDD record](testing/life-timeline.tdd.md) for checkpoint and
evidence detail.

## Reality review loop v2 candidate (2026-10-19)

现实标准 v2 与回执闭环已形成源码候选，当前功能 GREEN commit 为
`2387afd7b1968c73b18a8146f5bc80a611bb6fd8`（25 files，`+967/-55`；另有
4 个此前 RED commit 中内容无差异的测试文件，不计入该提交差异）。独立复核
的最终结论仅为功能/源码候选 READY，未发现明确未解决的目标范围 P1/P2；这不
是完整产品或阶段 PASS。

RED 历史保留为历史：backend 初始 checkpoint `b0810ee` 有 5 项失败；receipt
与 duplicate selection checkpoint `de3ef1e` 的两项分别各有 1 项失败；API
auth/error/anonymous/source-row-id checkpoint `1d2898b` 有 3 failed / 3
passed。UI 条件映射与观察窗口文案也分别经历 `9f927f8`、`c595ad6` RED，已由
后续定向 UI 结果覆盖。独立 3-file 运行曾有 42 pass / 1 fail（唯一失败是
JSON 保存 round-trip）；之后对应 reality-v2/SQL 与 API/UI/history 定向运行
通过。上述批次有重叠，不相加作为全量测试。

已报告的局部 GREEN：backend 5 files / 29 tests，exit 0（session 79351）；
receipt helper 5 files / 90 tests，exit 0，70.06s；TypeScript 最终 session
92915 与相应 scoped lint 均 exit 0。此前 session 22121 的唯一 TS 问题为
`flatMap` 推断，后以显式泛型注解修复，未使用 `any` 或放宽 schema。UI 最终
3 files / 18 tests，exit 0，26.87s，scope lint exit 0。独立 reality-v2/SQL
2 files / 24 tests，exit 0，25.64s；另有 API/UI/history 4 files / 22 tests，
exit 0，10.03s；Chrome 375px 最后窗口筛选为 1 pass / 4 filtered，4.31s，不能
把 filtered 算作已执行用例。独立复核综合结论仍只覆盖选定源码/功能范围。

迁移 `20261018173334_formal_reality_criteria_review_v2.sql` 的 source
structure 检查 4/4 通过，但不是 PostgreSQL compile。生成器曾因 JS
`String.replace` replacement 中的 `$'` 注入尾缀而产生损坏 SQL；独立复核指出后，
`e724bfa` 保存有效 RED，随后通过 apply_patch 修正并获得源码结构检查通过。该迁移
尚未执行，且 Docker pipe 当前不可用。无 DB/Auth/RLS、全量 suite/coverage、真实
账户或阶段 PASS 结论。

exact 功能 SHA `2387afd7b1968c73b18a8146f5bc80a611bb6fd8` 的 clean detached
build 已在 session 94030 通过：`npm.cmd run build -- --webpack` exit 0
（compile 19.3s、TypeScript 41s、111/111 static pages 4.2s）。同一 SHA 的生产
预览在 session 37824 启动，`127.0.0.1:52340` Ready 274ms；`/` 与
`/app/simulation/result?run_id=60000000-0000-4000-8000-000000000002` 返回
200 / `s-maxage=31536000`，`/app/start?revise_run=60000000-0000-4000-8000-000000000001`
与 `/app/archive` 返回 200 / `no-store`。真实 Result API 返回 500 / `no-store`，
因为该 clean preview 没有 Supabase 配置；这只验证 fail-closed，不是 Auth 或 DB
验收。生产 CSS 浏览器 QA 已通过：命令
`node output/playwright/reality-review/production-qa.mjs http://127.0.0.1:52340`
exit 0，9.52s；实际 fixture chain 覆盖 3 executed samples / 9 steps / 3 targets。375px 与
1280px 均通过四份实际 CSS 加载及 timeline/review/receipt 检查；所查新内容无覆盖、
无横溢、UUID 文本、写入或页面错误，source-link href 指向预期站内来源；隔离浏览器
仅调用两次 mock、只读 Result/Outcomes GET 且无 cookies。Root 检视了本地截图，确认
所查 feature 区域清晰；不代表全局 AppShell 透明导航/overlay 问题已解决。该 QA 不是
Auth、真实账户或数据库验收。Git worker 已对 exact 功能 SHA 执行普通非强制
push，exit 0；live `origin=HEAD=upstream=2387afd7b1968c73b18a8146f5bc80a611bb6fd8`，
push 验证时 divergence 0/0、index 为空。功能已上传到开发分支，不代表 main、PR
或部署。后续 docs-only 更新不改变该功能代码，也不据此声称单独重新 build。
完整证据与边界见
[reality review loop TDD record](testing/reality-review-loop.tdd.md)。

## 新处境沿用已保存 Reality Profile 候选（2026-10-19；状态更新至 2026-10-20）

本候选为新处境提供显式入口，读取旧 Profile 后逐项复核，并在创建新
Seed 时以新 revision `1` 保存完整 Profile。旧资料编辑器仅复用为本次草稿
界面，不写回旧 Profile。未知项保持未知，旧资源变化量先清空并要求单独
确认；到期限制不会自动延期。旧人物、关系、行动规则与运行授权不会复制。
产品边界仍受 `docs/FUTURE_SIMULATOR_V2.md` 约束；本候选不改 V2 Core，也不
缩减九阶段目标。该流程不证明用户先前自述的自身历史真实。

RED 历史 checkpoint `a516fe0` 保存 API/UI 缺口：定向 API 运行 15 项中
14 failed、1 passed，Chrome intake 运行 5 项失败。后续 checkpoint `94e823a`
覆盖未知结果后的认证错误释放原请求，以及 continuation receipt 版本错误
仍被判成功；修复前相应 Chrome 定向运行有 3 项失败。RED 是历史失败证据，
不是当前验收结果。

当前候选 backend 定向 6 个文件、67 tests PASS，exit 0（3.64s）；owned
TypeScript 路径 scoped ESLint 8 个文件 exit 0、0 warnings，整仓 TypeScript
检查 exit 0。独立复核重叠重跑 6 个文件、67 tests PASS；两组结果相互重叠，
不相加。UI 冻结结果为 5 个文件、24 tests PASS，exit 0（74.50s），包括
17 项新 DOM 场景；UI scoped ESLint 与 TypeScript 组合检查 exit 0。检查覆盖
旧 Profile 不被 PUT、375/1280 入口与确认交互、768/1024 英文 Scene 边界、
source stale、资源变化量、到期限制、未知响应后的 401/403 锁定及错误版本
receipt。该组件套件的 CSS 使用 fixture。另有一项报告为 17 cases PASS、
exit 0（59.45s）的组件/DOM 检查；这不是 exact-feature production CSS 或
真实 Next 页面 QA。现有候选截图使用当前 React、mock HTTP 和较早的样式表，
不对应 exact-feature 构建产物。`production-qa.mjs` 只执行过 `node --check`，
exit 0；该语法检查本身不产生页面 QA 结果。此后 c0 exact-SHA 预览已实际
接受 QA 尝试并进行只读状态 probe；具体失败证据如下。当前没有完整
Scene/production CSS QA PASS 或真实账户验收。

构建修复的 RED checkpoint 为 `bbd22a0ba34ad608ed82abb8bdb562b1f145609c`：
`route.test.ts` 的类型守卫触发实际 TypeScript `TS2344`。GREEN 修复提交
`c0a8329e5b3c81cbb812d6d15ba0ffe7e9dfa2ab` 只改 `route.ts` 和
`route.test.ts`：GET 改为必需的 `Request` 参数，三个测试调用改为传入 Request；
没有改生产业务分支。相同类型检查 exit 0；3 个 API 纯逻辑测试文件 48 tests
PASS，2 文件 scoped lint exit 0。路由专项覆盖率为 statements 84.93%、
branches 80%、functions 85.71%、lines 92.85%，只针对该路由，不是全库覆盖率。
独立只读 diff review 确认常规 HTTP、Auth、owner、query 和 RPC 分支未变。

首次 exact-SHA clean build 对原功能提交
`da52ba21c25da55ec2e650bb78caab47a3fd4de6`（16 paths，`+1489/-429`）运行于
session `68999`，exit 1：compile 23.1 秒后 Next 生成的 `ParamCheck` 拒绝
`GET` handler 的 `Request | undefined` 首参数。此失败保留为历史；不得记为
`da52ba2` build 通过。Root 随后在修复 SHA
`c0a8329e5b3c81cbb812d6d15ba0ffe7e9dfa2ab` 的 clean detached worktree 重跑，
session `21670` exit 0：compile 50 秒、TypeScript 55 秒、110/110 static
pages 用时 5.2 秒。同一 SHA 的预览 session `67447` 在 `127.0.0.1:52340`
于 407ms Ready。该预览的 QA 已发现资料页状态缺陷：匿名 Profile GET 返回
500 后，加载文案短暂变为错误提示，又被全局本地化状态缓存改回加载中。
只读 DOM probe exit 0 观察到 442.4ms loading→error、691.9ms error→loading；
Save 仍禁用、真实写入为 0，未显示保存资料。Profile 是公开的空编辑壳，
API 保持保护；此前把该页假设为 page-level login gate 的 QA 断言无效。
后续 QA 脚本断言错误也有记录（[QA attempt history](../output/playwright/profile-continuation/qa-attempt-history.md)）；这些尝试不是 QA PASS。

共享文案缓存回归的 RED checkpoint `7ababfec891d04243865e5bf835882f49577e258`
在实际 Chrome 中 4/4 FAIL。GREEN 修复
`d1d53e5aafdec6ecf592a2fa7737d2075c659cb0` 只改 `localized-text-layer.tsx`
和新 DOM test：以当前 DOM 与上次翻译输出比较，区分刚更新的 React 文案；
不取消字典或 observer。producer 4/4 PASS、lint/TSC 0；独立 4/4 PASS、lint 0，
仅 limited READY。attribute-based opt-out 仍是既有边界；text-based opt-out
测试通过。`contenteditable` 与新外部文本恰等于旧译文仍是既有边界，不代表全量 i18n 验收。

Root 在 d1 exact-SHA clean worktree 执行 build（session `8228`）exit 0：
compile 23.5 秒、TypeScript 48 秒、110 pages 用时 4.6 秒。c0 preview
session `67447` 已停止且 listener 为 0；d1 preview session `30838` 于
`127.0.0.1:52340` 在 296ms Ready。d1 的 Profile 只读 probe exit 0：781.1ms
时从 loading 转为正确错误提示，之后 1,000ms 未回退；错误可见、Save disabled、
真实写入 0。GET 500 是该预览没有 Supabase 配置时的 fail-closed 响应，
不证明 Auth/DB 通过。证据为
[probe JSON](../output/playwright/profile-continuation/profile-status-probe-d1d53e5a.json)
和[375px 截图](../output/playwright/profile-continuation/profile-status-probe-d1d53e5a-375.png)。
旧 c0 probe 仍保留。d1 是当前功能交付候选 SHA
`d1d53e5aafdec6ecf592a2fa7737d2075c659cb0`。最终
`production-qa.mjs` 在该 exact preview 的 session `11232` exit 0，Build ID
`l1yle0-A9PpLEtJHAZNCB`。375/1280 的真实 Scene 返回 200，Intake 307→`/login`
（最终 200），Dashboard 登录提示 200，Profile 公共空 disabled editor 壳 200。
受保护 Profile API 因 Supabase 未配置返回 500，正确错误文案保持可见；此
Profile gate 是 BLOCKED，不是 Auth 或账户 PASS。

4 个 exact-build CSS 文件用于三个真实 React 组件类型：`FormalIntakeClient`、
`RealityProfileClient`、`SandboxLedger`；每类均检查 375px 和 1280px，共 6 项
组件/视口检查，使用 mock HTTP、stub AppShell/language。覆盖 18 项资料复核、
1 项资源变化量确认、到期限制修正、完整
body/key 精确重试、旧 Profile GET/PUT 一次，以及 Dashboard 在两种宽度无横溢。
结果为 pageErrors 0、consoleErrors 2（均为未配置 Profile API 的 500）、真实
写入尝试/写入均为 0。Root 查看了聚焦截图，确认检查区域清晰；不代表全局布局、
登录账户私有路由或完整产品验收。报告见[QA summary](../output/playwright/profile-continuation/production-qa-summary.md)
和[result JSON](../output/playwright/profile-continuation/production-qa-result.json)。

迁移 `20261018180647_reality_profile_new_situation_continuation.sql` 与
`supabase/tests/reality_profile_continuation_test.sql` 仍只是 authored 候选。
Docker info 于 2026-10-20 重查 exit 1，Linux Engine pipe 不存在；未执行
PostgreSQL 编译、migration、pgTAP、Auth/RLS 或真实并发/账户验收。Gitworker 已将
exact d1 功能 SHA 普通非强制推送到当前开发分支，更新范围 `73ff..d1`、exit 0；
push 验证时 live `ls-remote`/HEAD/upstream 均为完整 d1 SHA，ahead/behind 为 0/0，
index 为空。本次文档内容另行 docs-only 收尾，不改变已 build 的 d1 功能源码，
也不暗示重新 build。此上传不代表 main、PR、部署、DB/Auth/RLS 或九阶段 PASS，
本候选也不是完整产品 PASS 或上线声明。当前优先完成
本功能；后续 B3 仅做契约设计，不写代码。
完整命令、范围和边界见[新处境延续 TDD 记录](testing/profile-continuation.tdd.md)。

## Track B B3 多领域人生气候候选（2026-10-20）

前文“后续 B3 仅做契约设计，不写代码”保留为该记录时的计划；本节记录之后
形成的独立 B3 候选状态。功能候选已提交并推送到开发分支；本次文档更新不改变
功能源码，也不代表对文档提交另行构建。

B3 是固定九阶段路线中第 6 阶段的一个功能候选：以当前提交 Seed 和完整
Reality Profile 为冻结起点，显式比较 baseline 与至少两个备选路径，按一年四
季度或三/五年年度粗阶段，保留明确数量、单位、周期、约束和 Event→Claim 证据链。
它不缩减长期产品总目标，不等于完整 Track B、阶段 PASS、上线或最终验收；B1/B2
合同、请求哈希和历史保持原样，V2 Core 不变。

本批历史 RED checkpoint 为 `9f3fa9b`（API）与 `8c1c25a`（UI）。B3 功能候选
提交为 `611460724ed075f44139258e2b3a977d50bb4eca`，34 files、`+3101/-3`；
普通非强制推送 exit 0，Root 随后核对 live `ls-remote` 与该 SHA 一致，
push 核验时 HEAD/upstream divergence 为 0/0、Git index 空。它已上传开发分支，
不是 main、PR、部署或发布。以下测试数按作者报告、独立评审任务和 Root 自己的选定复跑分别记录，
不相加：

- Engine 作者完成两项 P2 返修后，报告 6 files / 50 tests PASS、scoped ESLint
  0。独立评审任务复跑同一 6 files / 50 PASS，exit 0（8.28 秒），scoped
  ESLint 0；此前两项 targeted 复现均不可再现，也未发现该 engine 范围内新的
  P1/P2。Root 核查并接受这份纯 engine 候选复核报告；Root 自己另只运行了
  contracts+admission 17 cases 与 boundaries+source 10 selected cases，不是亲跑
  engine 全部 50 项。此结论不代表整批 B3 或第 6 阶段 PASS。
- Backend 作者报告 4 files / 40 tests PASS；coverage 为 statements 91.34%、
  branches 85.28%、functions 100%、lines 96.12%，TypeScript 与 scoped lint
  均 exit 0。这是作者报告，不代表整个仓库构建或数据库验收。
- 两项 UI P2 已由原独立评审任务关闭：独立任务复跑 `b3-ui-dom.test.ts`
  13/13 PASS，exit 0（62.49 秒），两项原只读 Chrome 等价探针也 exit 0。Root
  核查并接受报告；Root 未亲自复跑全部 13 项。UI 作者修复后报告 3 files / 16
  tests PASS、scoped lint 0、TypeScript 0。此范围关闭重复 rule order 和 stale
  edit index 两缺陷，不声称所有规则组合均可提交。
- Root 独立选定的 contracts+admission 为 17 PASS，另一次 boundaries+source
  为 10 PASS；两组存在重叠，不可合并为总测试数，也不能替代全模块验收。
- 首次 API/UI 独立评审任务报告 5 files / 44 PASS，范围有重叠，不能与其他计数
  相加。以上不是整仓完整测试套件。

Root 在精确 feature SHA 的干净 detached checkout
`C:/Users/clf04/Documents/AI推演/.astraloom-build-3d446a2` 执行
`npm run build -- --webpack`，session `57797` exit 0（compile 33.3s、TypeScript
60s、110 static pages 5.6s）。Root 先停止自己的旧 preview `30838` 并核实
listener 0；新 production preview session `6893` Ready（348ms），地址
`127.0.0.1:52340`，Build ID `-ypTxip0IQL53S30VLw-o`。有界 QA 的 JSON/summary
见[`production-qa-result.json`](../output/playwright/life-climate-b3/production-qa-result.json)
与[`production-qa-summary.md`](../output/playwright/life-climate-b3/production-qa-summary.md)。

最终 QA 脚本 exit 0，并核对了 SHA、HEAD、磁盘 BUILD_ID 与 served CSS 字节。
实际 B3 页面、旧入口及 signed-out archive 在 375/1280 宽度共 6 docs HTTP 200、
无横溢；加载 4 个 CSS 文件，但挂载的 React 类型只有 `B3Client`、`B3Result` 两个。
mock HTTP + 实际 React/pure engine/production CSS 覆盖完整 14 维、2 个备选、
六位数量输入及单位/周期、六域、上下文、义务、claim 锚、迁居/学习/readiness、
三条路径、窄屏未知网络下注册 intent 刷新恢复、401 仍锁、3 次 POST body/key
完全一致、来源/horizon 确认重置及同 digest 历史隔离。pageerrors 0；console 10
（真实 API 503×6、旧 Profile 500×2、mock 网络
错误 1、401 1）；27 个 `ERR_ABORTED` 和 1 个 deliberate `ERR_FAILED` 保留；真实写入
0。Root 查看 375/1280 的四张聚焦截图，检查区域未见裁剪，不是全局 shell 视觉验收。

QA attempt 01/02 失败被保留：其 fixture 选择同季度 phase-2 recurring flow 作为
phase-1 relocation 前提，engine 按阶段顺序合法拒绝 `invalid_b3_request`。将 fixture
guard 调为 `cash >= 1000` 后主旅程通过，没有放宽生产 schema。尚知一个非阻断 UX
缺口：UI 可选择不合法前提顺序，提交前解释不足；API 有权威拒绝回执。mock 裸 422
不是 production 锁死证据。source/intents/runs 实际 API 503、旧 Profile API 500 是
预览配置/Auth 不可用，记 BLOCKED 而非 PASS。

Docker `info` 最近复查 exit 1，Linux Engine pipe 不存在；迁移、pgTAP、PostgreSQL、
Auth/RLS、真实账户和跨设备真实恢复均未验收。不可据此裁定整个 Astraloom BLOCKED；
九阶段总目标仍 active。B3 仅是第 6 阶段功能候选，不是完整 Track B、Stage PASS、
部署或上线。完整合同、范围和证据边界见[B3 TDD 记录](testing/life-climate-b3.tdd.md)。
本次只更新五份文档，不更改功能实现或历史 B1/B2。

## Track A watchpoint review 与 B3 authoring 补充（2026-10-20）

以下是新一批候选状态，不覆盖前面的 B3 交付记录，也不把旧 preview 的结果
迁移到新功能。`formal-run-watchpoints-v1` 只作为既有 Outcomes GET 的派生投影：
服务器先验证 owner、完成态 Run、durable Forecast Lock 与冻结 v2 criteria，再按
精确代表 trajectory/seed、Event/rule、ordinal step、Claim 和 review-group 顺序投影。
每次复核只使用一条完整 observation receipt；缺项仍未知。最多 192 个 watchpoint，
每条 receipt 最多 384 个 review 项。没有新 POST/hash/RPC/table/bundle/schema/Core
写入；旧运行不回填。visible-response、resource-guard 等局部差异不是整组场景评分、
真实概率、自动学习或因果结论。完整边界见
[数据合同](DATA_CONTRACTS.md#track-a-formal-run-watchpoint-review-projection-candidate-2026-10-20)、
[API 合同](API_CONTRACTS.md#track-a-formal-run-watchpoint-review-projection-candidate-2026-10-20)、
[UI 约束](UI_ACCEPTANCE.md#track-a-formal-run-watchpoint-review-candidate-2026-10-20)
和[watchpoint TDD 证据](testing/watchpoint-review.tdd.md)。

当前证据按各自范围报告，不合并重叠测试数：

- Backend 作者的 6 文件/54 项定向运行通过；另一次冻结态 2 文件/32 项通过，
  不是把两次相加成 86 项。独立审查复跑 2 文件/32 项，exit 0、23.19 秒；Root
  又复跑同一重叠选择，exit 0、19.21 秒。旧 HTTP/contracts/prewrite 3 文件/6 项
  另行通过，exit 0、7.76 秒。三个新 production modules 的定向覆盖率为
  statements 92.89%、branches 89.47%、functions 100%、lines 99.16%；作者 scoped
  ESLint 与 TypeScript 均 exit 0。上述为候选源码检查，不是整仓验收。
- UI RED `8d8ddc2` 曾有 3 个运行失败；后续 Result 跨 Run 切换又复现 pending
  输入丢失 RED `9aca269f`。作者冻结后的 UI 命令 4 文件/27 项通过，exit 0、
  81.19 秒；5 paths scoped ESLint 与 TypeScript 均 exit 0。一个 pending 恢复用例
  的 GREEN 11.19 秒属于最终 UI 套件子集，不重复累计。独立审查任务也复跑 4 文件
  27/27 PASS，exit 0、92.91 秒；但进一步审查复现 shape-valid dangling watchpoint
  references 仍可启用观察保存的 P2，审查结论与处置仍 PENDING。作者未验证完整双
  交错运行链，不能扩大为全程 UI PASS。
- B3 prerequisite authoring 的 RED checkpoint 为 `371dbf0`。helper + editor 定向
  2 文件/10 项 PASS、13 filtered，exit 0、29.53 秒；独立审查为 10 PASS、13 skipped，
  exit 0、21.67 秒；recovery 选择为 1 PASS、17 skipped，exit 0、7.16 秒。Root
  的 1 文件/5 项 exit 0、1.41 秒与作者运行重叠，不另计。该 helper 只约束 UI 可选
  前提的阶段、固定 phase、顺序、path 与循环提示，engine/API 仍是权威，不修改 B3
  数据合同或运行逻辑。详见[B3 TDD 后续](testing/life-climate-b3.tdd.md)。

状态边界：watchpoint 源码提交为
`3a6dc6138e39c0627c33f667432c135dd7fac818`（17 paths，`+587/-36`），尚未 push。
Exact-SHA build session `38414` 的编译阶段 exit 0、48 秒；记录时 TypeScript 仍在运行，
因此整批 build 结果未定。当前 watchpoint 专属 production preview 与实际 API 请求均
未执行；旧 B3/Profile preview 的 503/500 不适用于此 endpoint。独立 UI review 仍有
上述 P2 待结论。Docker Engine 不可用；PostgreSQL/migration/pgTAP、Auth/RLS、owner
isolation 和真实账户验收未完成。旧 611 preview 已停止且 listener 为 0，不能作为
当前 watchpoint QA。两项候选都不代表完整 Track B、Stage PASS、部署或九阶段总目标完成。

## 2026-11-15 watchpoint 公共 DTO 修复与后续设计状态

本节是 11 月 15 日的后续记录，保留上方 10 月 20 日证据为当时状态。
独立 UI 审查虽复跑了原 4 文件/27 项并全部通过，后续仍发现 shape-valid
watchpoint `targetKey` 指向不存在 target 时，子面板出现告警但父级 Result
仍可提交 1 条观察的 P2。该问题针对完整 typed projection 的跨引用校验，不能用
面板局部提示代替。

- 本地修复提交为 `b2534a76c115644aaf3c34fc19668614e48f7c11`，仅 2 paths
  （`contracts.ts` 与纯引用测试，`+124/-2`），尚未 push。作者定向 RED 选择
  50 PASS、9 filtered，exit 0、16.20 秒。原 watchpoints 32 项加原 contracts
  2 项共 34 PASS、3 files、33.30 秒；新 DOM P2/resource/cross-Run unknown/
  401-403 选择为 5 PASS、5 filtered、26.36 秒。3 paths scoped ESLint、TypeScript
  和 diff check exit 0。各次选择不合并相加。
- 独立 Astra 审查复跑 50 项，50 PASS、9 filtered、11.59 秒；仍在检查恢复与合法
  legacy 兼容边界，尚无最终 READY 结论。b253 exact-SHA clean build 在 session
  `34915` 运行中；production preview 未启动，52340 无 listener，尚无页面 QA。
  `production-qa.mjs` 的 `node --check` exit 0 仅证明脚本语法可解析。
- 3a6 功能提交的 exact-SHA build `38414` 后续确已 exit 0：compile 48 秒、TypeScript
  86 秒、110 static pages 5.3 秒，`BUILD_ID=aZhlVjxQjRjCpwlSYpTeE`。这是本次 DTO
  修复前的历史基线，不能代替 b253 build 或页面 QA。
- “无 schema 写入”在此仅表示无持久化数据库 schema、migration、table、Outcome
  writer、POST/hash/RPC 或 V2 Core 变化；公共运行时 DTO validator 的跨引用规则确有
  收紧。Docker `info` 于 11 月 15 日 exit 1（Linux Engine pipe 不存在）；PostgreSQL、
  migration/pgTAP、Auth/RLS、跨用户隔离和真实账户仍未验收。九阶段目标保持 active，
  当前不裁定阶段 PASS 或整体验收。

后续 What-if 目前只有只读设计约束，尚无实现或交付：独立 comparison ledger、一次只改
一个条件、同一新起点和同一 seed pair、单一 adapter 与 policy identity、复用
`compareSensitivityV2`，使用新的时钟，不继承父 Run 的权限，也不修改 V2 Core。
按最新用户优先级先推进功能，完整 QA 后置；这不改变固定九阶段路线，也不构成阶段完成。
