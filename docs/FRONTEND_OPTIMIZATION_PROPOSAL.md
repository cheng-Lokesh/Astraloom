# Astraloom 前端高定重构设计方案（V9 · 星渊寂仪体系）

> **体系命名**：**V9「星渊寂仪」（Astraloom Celestial Sanctuary System）**  
> **锁定母版**：[`docs/astraloom-ui-master-system.html`](./astraloom-ui-master-system.html)（用户已锁定为正式审美基准）  
> **美学定位**：深空秘境天文台（Forbidden Observatory）× 精密天文怀表蚀刻工艺（Haute Horlogerie）× 东方典雅书卷韵味（Preset C「楷韵星典」）  
> **工程基线**：基于 `Astraloom-stage2`（Next.js 16 + React 19 + Tailwind v4），严格遵守 `PRODUCT.md`、`AGENTS.md`、`docs/FUTURE_SIMULATOR_V2.md` 与 `docs/UI_ACCEPTANCE.md` 的全部产品边界、可访问性与自动化测试契约。

---

## 一、审美总纲：神秘、克制、精密

Astraloom 是一台**私密、克制、精密的人生推演观测仪**——拒绝高饱和霓虹紫/荧光青、拒绝七彩炫光与游戏感珐琅徽章、拒绝厚重浮雕金字，也拒绝千篇一律的浅灰 SaaS 面板。

### 三大核心美学法则
1. **86 / 11 / 3 严格色比与单一光源**  
   - **86% 暗夜黑曜石与烟熏玻璃**：`#050711` 深空底色与 `rgba(11, 16, 32, 0.74)`–`rgba(20, 29, 54, 0.90)` 烟熏玻璃层级，保留深渊静谧感，同时维持高可读对比度（WCAG AA+）。
   - **11% 月光白铂与钛银灰**：`#F6F2EA` 月光主字、`#CBD4E6` 钛银次字、`#8F9DBB` 星灰辅字，彻底告别刺眼纯白。
   - **3% 唯一光源 · 香槟星光（Champagne Starlight）**：`#EED197` / `#FFF8E6` 仅以 `1px` 发丝光轨、星芒焦点、游标刻度与激活态细线出现。
2. **Preset C「楷韵星典」排印体系（零厚重浮雕、零极细游丝）**  
   - **展示标题体**：`Baskerville` + `Kaiti SC`（统一 `400` 字重）配纯月光铂金渐变，兼具西方天文典籍与东方书卷气。
   - **斜体铭文**：`Hoefler Text Italic` / `Baskerville Italic`。
   - **界面与正文**：`Optima` + `PingFang SC`（`400` 主体，温和优雅、久读不累）。
   - **星历遥测等宽**：`JetBrains Mono`（本地字体，用于坐标、时间周期与等宽数值）。
3. **认知诚实即高级（Epistemic Honesty as Luxury）**  
   不伪造 `ONLINE / LIVE / READY` 状态灯、虚假百分比或宿命论口号；将 Astraloom 最核心的哲学——**严格区分「现实事实」「显式假设」「条件模拟」「明确未知」**——锻造成全站统一的四态星象符号（永不依赖单一颜色传达）。

---

## 二、已锁定设计规范（V9 Design System）

### 2.1 色彩 Token（`src/app/tokens.css`）

| 层级 | Token 名称 | 色值 | 职责 |
| :--- | :--- | :--- | :--- |
| **深渊底色** | `--astral-void` | `#050711` | 页面基底与深空径向星云微光 |
| **烟熏玻璃层（L1–L3）** | `--astral-glass-1` / `2` / `3` | `rgba(11, 16, 32, 0.74)` – `0.90` | 侧栏、卡片与工作台模块主表面 |
| **月光主色** | `--astral-platinum` | `#F6F2EA` | 主标题与正文主色 |
| **钛银次色** | `--astral-silver` | `#CBD4E6` | 正文段落与说明文字 |
| **星灰辅色** | `--astral-ash` | `#8F9DBB` | 眉标、刻度、次级辅助信息 |
| **香槟星光** | `--astral-gold` | `#EED197` | 唯一光源：1px 发丝线、聚焦光晕、品牌星芒 |
| **星光白炽** | `--astral-gold-core` | `#FFF8E6` | 焦点高光与主按钮极细折射光棱 |
| **静谧星蓝** | `--astral-blue` | `#92ACD9` | 条件模拟轨与理性指示 |
| **静谧翡翠** | `--astral-jade` | `#8DD4B8` | 已确认现实事实（Reality） |
| **假设琥珀** | `--astral-amber` | `#E5B973` | 显式条件假设（Hypothesis） |
| **日蚀绯红** | `--astral-crimson` | `#D97E88` | 仅用于安全降级与危险确认 |

### 2.2 四态认知星象符（`EpistemicSigil`）

| 认知态 | 专属符号 | 矿物色 | 边框工艺 | 语义 |
| :--- | :--- | :--- | :--- | :--- |
| **事实 · REALITY** | 四芒星 `✦` | 静谧翡翠 `#8DD4B8` | `1px solid` 实线 | 本人确认或有据可查的现实事实 |
| **假设 · HYPOTHESIS** | 双重菱 `◈` | 假设琥珀 `#E5B973` | `1px dashed` 虚线 | 显式声明的模拟前提与条件假设 |
| **模拟 · SIMULATION** | 轨道三角 `△` | 静谧星蓝 `#92ACD9` | `1px solid` 微光实线 | 沙盘推演生成的事件与条件结论（非现实） |
| **未知 · UNKNOWN** | 日蚀空环 `◌` | 星灰 `#8F9DBB` | `1px dotted` 点线 | 明确保留未知或尚未建模，绝不补造 |

### 2.3 组件文法（`src/app/astral-foundation.css` & `src/components/ui-foundation.tsx`）
- **八角双斜角黑曜石碑（`MonolithCard`）**：采用八角倒角外框 + 1px 香槟发丝内框 + 顶部游标刻度与四角微光星标 `✦`。
- **六态雕塑按钮（`Button` / `ButtonLink`）**：`eclipse`（日蚀棱镜主 CTA）、`horizon`（天际地平胶囊）、`reticle`（收缩星瞄）、`meridian`（子午发丝文字链）、`crimson`（日蚀绯红危险态），保留 `primary / secondary / ghost / danger` 向后兼容映射。
- **表单与无障碍**：全部交互控件满足 `min-h-11`（`≥ 44px`）、香槟金 `focus-visible` 焦点环、`active:scale-95` 触感反馈，以及 `prefers-reduced-motion: reduce` 静态降级。

---

## 三、分阶段落地进度与路线

1. **Phase 1（已完成 · 设计系统底座与全局壳层）**：
   - 新增 `src/app/tokens.css` 与 `src/app/astral-foundation.css`，统一 V9 色彩、Preset C 字体、八角黑曜石面板与按钮规范，并保持全部旧 Token 别名兼容。
   - 收口 `src/app/layout.tsx` 全局 CSS 导入（由 7 份缩减为 5 份核心层，移除 5 份旧版废弃主题/首页样式）。
   - 重构 `src/components/ui-foundation.tsx`（清除全部 `#f7f8f4`/`#11150f` 等浅色残留，新增 `MonolithCard`、`EpistemicSigil`、`CelestialDivider` 与 V9 按钮变体）。
   - 重构 `src/components/app-shell.tsx` 与 `src/components/app-shell.module.css`（236px 烟熏黑曜石侧栏、1px 香槟金子午线、日蚀棱镜「新建推演」主 CTA、极简几何星象导航图标与移动端安全区底部栏）。
2. **Phase 2（已完成 · 我的沙盘 `/app/dashboard`）**：
   - 重构 `src/app/app/dashboard/sandbox-dashboard-client.tsx` 与 `src/app/app/dashboard/dashboard-sections.tsx`：落地 `MonolithCard` 观测台头图、14 维现实完整度 SVG 星盘环、4 节点香槟金沙盘校准子午线、日蚀棱镜主 CTA、八角倒角 `PLATE I–III` 快捷场景卡与默认折叠的 14 维现实账本。
3. **Phase 3（已完成 · 首页 `/`、推演结果工作台 `/app/simulation/result` 与只读关系星图）**：
   - 重构 `src/app/page.tsx` 与 `src/app/formal-hero.css`：清除亮青 `#6ee7f5` 按钮残留，统一 Preset C 月光铂金主标题、日蚀棱镜/天际地平 CTA、四态认知星象条与 `PLATE I–III` 黑曜石母题卡。
   - 重构 `result-workbench.tsx`、`result-section-navigation.tsx`、`life-timeline.tsx`、`evidence-detail-drawer.tsx/.module.css` 与 `formal-relation-map.tsx/.module.css`：落地四态认知星象符、条件结论与时间线周期的香槟金因果联动高亮、L3 烟熏黑曜石证据检视舱，以及深空极坐标只读关系星图。
4. **Phase 4（后续可选 · 其余子页面细化）**：
   - 逐步将 `/app/new/*`、`/app/archive`、`/app/settings` 等次级页面细化至同一套 V9 观测台组件粒度。

## 2026-11-25 C 端工程合并

V9「星渊寂仪」母版继续定义颜色、排印、材质和控件。`../astraloom_product_complete.html` 定义产品结构和操作路径。示例剧本用于独立展示，账户工作台读取每次运行自己的材料、路径与事件。

| 模块 | 入口 | 工程连接 |
| --- | --- | --- |
| 决策总控台 | `/app/dashboard` | 处境和周期录入、示例模板、继续最近运行、账户档案 |
| 3D 深空沙盘 | `/app/simulation/running`、`/app/simulation/result` | 真实进度、结果回放、分支及轨迹样本、只读人物与事件关系 |
| 平行分支实验室 | `/app/compare` | 比较已经计算的路径及其条件、结论和支撑事件 |
| 人物智能体库 | `/app/agents` | 当前运行的人物及关系；沙盘内可按推演事件检索人物依据 |
| 现实证据库 | `/app/evidence` | 区分冻结材料和后续补充；后者可核实或证伪，复核后带入下一轮 |
| 行动与现实追踪 | `/app/actions` | 三种沟通模板、本机清单、账户观察和独立续演入口 |
| 档案与校准复盘 | `/app/archive` | 已完成推演、搜索和对比、进入结果继续回访 |
| 偏好、订阅与隐私 | `/app/settings` | 浏览器偏好与已有账户、费用及隐私入口 |

立项保留一次人物确认，后续模型准备和运行由系统编排。正式推演采用账户内唯一运行 ID，冻结结果保持可回看，主动调整通过独立的新运行进入。真实材料与模拟事件保留各自来源。试算争议条件时使用预先确认的方案；界面仅呈现引擎实际计算出的样本和条件结论。

正式环境启用证据库新增材料前须先部署 `20261125081144_workspace_evidence_ledger.sql`。人物问答根据已有事件返回依据，当前版本未向生成模型发送用户材料。
