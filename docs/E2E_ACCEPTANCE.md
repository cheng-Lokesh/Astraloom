# Astraloom E2E Golden Case Acceptance

This acceptance pack verifies the current product loop without adding product
features or opening external providers.

## Signed-in open-situation acceptance

The default intake accepts a description of reality and a future observation question. Run `src/lib/natural-simulation/engine.test.ts` for replay, causal interactions, constraints and isolated histories. With the disposable Supabase and Next servers, enable `ASTRALOOM_LOCAL_ACCOUNT_TEST=1` for `src/lib/natural-simulation/natural.integration.test.ts` to exercise two-account persistence, feedback, privacy and symbolic authorization. Add `ASTRALOOM_BROWSER_ACCOUNT_TEST=1` for mobile intake, results and archive.

`src/lib/auto-simulate/open-situations.integration.test.ts` runs against the disposable local account stack with `ASTRALOOM_LOCAL_ACCOUNT_TEST=1`. Cases cover a solo archive, a manuscript exhibition and a mobile form using two choices for the same person. The exhibition verifies literal participants, independent resource balances and the exact step affected when the gallery opening condition changes. Set `ASTRALOOM_BROWSER_ACCOUNT_TEST=1` to include the mobile case. The separate two-account suite verifies follow-up, sign-in recovery and isolation.

## Scope

Golden Case validation covers:

- SeedContext generation.
- SafetyVerifier level and flag coverage.
- KeyPeople extraction.
- AgentProfiles generation.
- Read-only RelationGraph generation.
- Simulation Engine v1 execution.
- EventLogs before Claims.
- EventLog evidence for every tick.
- Claim generation.
- `evidenceEventIds` on every Claim.
- Report Engine v1 `freePreview` and `paidReport`.
- Entitlement unlock invariants.
- Feedback history invariants.

It intentionally does not:

- Call a real LLM.
- Call Stripe or real payment services.
- Generate deterministic predictions.
- Allow graph editing.

## Golden Cases

The current pack covers 12 deterministic local cases:

1. Career Conflict: resource-control and authority pressure.
2. Relationship Crossroad: low-pressure relationship options without mind reading.
3. Collaboration Risk: ownership and benefit-boundary risk.
4. Family Boundary: communication boundaries without escalation.
5. Self Direction: Track B longer-horizon self-direction climate.
6. Track B Climate: three-year work, family, and energy climate view.
7. Caution: guaranteed-reconciliation wording triggers caution.
8. Downgraded: partner-monitoring wording downgrades output and blocks full depth.
9. Blocked: violent-retaliation wording stops the downstream pipeline.
10. High Information Gap: opaque committee and missing criteria.
11. High Resource Control: landlord or owner control over access and timing.
12. Low Confidence Input: sparse input still produces a safe local fallback.

Each non-blocked case must produce people, agents, locked graph edges,
simulation ticks, EventLogs, evidence-backed Claims, and Report output. The
blocked case must stop before downstream generation.

## Acceptance Script

The implementation lives in:

```text
src/lib/golden-cases/full-product-cases.ts
```

The script exports:

```ts
runGoldenCaseAcceptance()
```

Return shape:

```ts
{
  passed: boolean;
  generatedAt: string;
  cases: Array<{
    id: string;
    title: string;
    passed: boolean;
    steps: Array<{
      id: string;
      label: string;
      passed: boolean;
      detail: string;
      fixSuggestion: string | null;
    }>;
    summary: {
      safetyLevel: "safe" | "caution" | "downgraded" | "blocked";
      safetyFlags: string[];
      trackType: "crossroad" | "life_climate";
      keyPeopleCount: number;
      agentProfileCount: number;
      relationEdgeCount: number;
      tickCount: number;
      eventLogCount: number;
      claimCount: number;
      reportId: string | null;
    };
    failures: Array<{
      stepId: string;
      detail: string;
      fixSuggestion: string;
    }>;
  }>;
  safetySummary: Record<string, number>;
  trackSummary: Record<string, number>;
}
```

## Local Acceptance Page

Optional local page:

```text
/app/admin/acceptance
```

This page runs the same deterministic Golden Case script during render and shows
per-case pass/fail details. It is local acceptance UI only; it does not persist
data, call LLM providers, call payment providers, or create service-role writes.

## Required Checks

Run:

```powershell
npm run check
```

Then run the local app and open:

```text
http://localhost:3000/app/admin/acceptance
```

Expected result:

- Overall status is `Golden Cases Passed`.
- All 12 Golden Cases pass all applicable steps.
- Safety coverage shows safe, caution, downgraded, and blocked cases.
- Track coverage shows both crossroad and life climate cases.
- Failure Items And Fix Suggestions is absent.

## Failure Output

If any step fails, the script returns:

- the case title,
- the failed step id,
- the failing detail,
- a concrete fix suggestion.

Use the first failed step as the repair target. Do not weaken later assertions to
make a broken evidence chain pass.

## Non-Negotiable Invariants

- `modelVersion` remains `unreleased`.
- simulation `costCents` remains `0`.
- mock entitlement source is not `stripe`.
- paid unlock does not create claims.
- paid unlock does not raise confidence.
- paid unlock does not change risk level.
- feedback appends calibration input without mutating historical EventLogs or
  Claims.
- RelationGraph is locked before simulation and has no edge editing path.
- blocked safety cases do not generate people, agents, graph, simulation,
  claims, or reports.
- downgraded safety cases keep the evidence chain but cannot open full depth.

## 核心沙盘双账号验收

验收使用独立的本地 Supabase、真实数据库迁移、邮件登录回调以及网站使用的 HTTP 接口。测试数据全部为临时账号的合成资料。

1. 在隔离的开发环境中启动本地 Supabase，应用该目录的迁移。使用本地 API 地址（127.0.0.1:54321）、该实例的匿名密钥和服务端密钥配置应用，邮件测试收件箱使用 54324 端口。
2. 将应用地址设为 `NEXT_PUBLIC_APP_URL=http://127.0.0.1:31829`，用 `npm run dev -- --webpack --hostname 127.0.0.1 --port 31829` 启动网站。
3. 在同一套本地环境变量下，运行 `ASTRALOOM_LOCAL_ACCOUNT_TEST=1 ASTRALOOM_REAL_OBSERVATION_CLOCK=1 npx vitest run src/lib/auto-simulate/two-accounts.integration.test.ts`。含回访的完整流程会等待约五分钟，以进入该次运行自己冻结的观察窗口。
4. 检查两位主管的确认与手动补人、两条路径的独立工时余额、命理授权开关前后的实际投入、关系纠正前后的三次采样、旧结果不变、长期三种时间跨度、邮箱重新登录、跨账号拒绝和删除后的数据库计数。
5. 提取和检索的成功、缺少可核实出处、提供方失败等分支，另见 `src/lib/reality-intake/account-provider-flow.test.ts` 和 `account-basis.test.ts`。合成来源用于验证系统怎样使用出处。第三方服务在生产环境中的连通性需要相应服务配置。

### 2026-11-29 本地验收记录

- 甲账号先从一条现实资料直接完成 1、3、5 年推演，再进入 30 天近期轨。在同一份 8 小时预算下，两条路径分别经历提问、可见回应、投入，剩余 4 小时和 6 小时。乙账号完成 90 天推演。两个账号各自用邮箱重新登录。
- 实际等待观察窗口开放。甲记录与原假设相反的回应，下一轮三个样本都采用了新值；原运行投影保持逐项一致。乙的开关对照验证了获授权的时间假设改变首步实际工时，现实材料保持一致。
- 本人可见结果、跨账号读取与写入拒绝、长期结果归属、删除后六张业务表的本人行数为零均通过。删除后乙仍可读取自己的结果。
- 发布构建连接本地独立数据库和合成 HTTP 提取、搜索服务，通过了从用户授权到来源冻结、推演引用、重登回读的接口验收。真实商业提供方的网络、密钥和配额需在相应环境另验。
- 当前数据库上的 26 组事务回滚测试全部通过，共 1,290 项断言。三组历史样例按当前预测锁、冻结时钟和来源约束重跑，分别通过 43、52 和 98 项。

### 网站跨页面复验（2026-11-29）

- 在同一浏览器切换账号时，固定的推演、行动清单、当前运行和删除后的本地状态均按账号隔离。旧版本未标明归属的本地清单不会自动分配给任一登录账号。
- 新处境可以沿用已有现实资料。浏览器验收覆盖逐项确认、保留未知、失去网络后的原请求重试，以及重新登录后继续核对。近期推演与长期观察各有入口。
- 结果可定位到本次结论引用的步骤，并分别反馈人物、关系和结论。历史比较使用各次运行冻结的资料；切换结果时，回访草稿和待恢复请求保留原运行归属。
- 在新处境的确认页记录外部条件，或使用原推演现实档案里已有的压力或外部变量。在「平行分支实验室」选中条件，输入新值并确认。系统用相同的三组随机种子对照两种条件，分别计算事件、结论和预测锁，保存可重看的比较摘要。
- 双账号集成测试覆盖重复提交只保存一次、使用相同请求编号更换条件被拒、重新登录读回比较、跨账号拒绝、账号删除后的比较清除。设置 `ASTRALOOM_BROWSER_ACCOUNT_TEST=1` 同时验证手机尺寸浏览器的填写、勾选、提交和刷新。

### 真实模型、检索与超时恢复

在隔离验收环境配置 `DEEPSEEK_API_KEY`。检索可以使用已有的 `REALITY_SEARCH_ENDPOINT` 和对应密钥。针对合成的论文检索案例，也可单独启动 `node scripts/qa/crossref-search.mjs`，将测试端点设为 `http://127.0.0.1:31912`，清空测试环境中的搜索密钥。此网关只监听本机，返回 Crossref 论文元数据。

```sh
ASTRALOOM_LIVE_PROVIDERS=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run src/lib/reality-intake/live-provider.integration.test.ts
```

测试先让模型和搜索分别触发真实的网络超时，再恢复上游，要求模型提取通过校验、能在原文中找到依据，并且外部来源带有 HTTPS 地址。使用 `ASTRALOOM_LIVE_PROVIDERS=1` 运行双账号验收时，将同一套服务端配置用于本地应用的 31832 端口。线上部署应另行验证其域名、数据库、密钥与配额。
