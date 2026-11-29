# AI 首读

本项目每次新会话的第一步是完整阅读[PRODUCT.md](PRODUCT.md)，再按当前任务查阅工程资料。产品范围、核心功能和增值功能以该文档为准。

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project Astraloom Governance

实施前按任务查阅 docs 中对应的 API、数据、安全与验收规范。

Treat Codex as the implementation crew, not the product owner. The founder is the product director and architecture approver.

# Default Delivery Platform

- Unless the founder explicitly mentions another platform or client, all requests default to the website only.
- Do not automatically extend website work to WeChat Mini Programs, native mobile apps, desktop apps, browser extensions, or other clients.
- If another platform is explicitly requested, limit the additional work to the platform(s) named in that request.

## Task Model Selection

Added 2026-10-06 at the founder's direction. Select the model and reasoning effort by task:

- Complex simulations or cross-module design, difficult repairs, Auth/RLS/database security, and independent reviews: `gpt-6.1-sol` with `high` reasoning.
- Routine feature development and clearly scoped module integrations: `gpt-6.1-sol` with `medium` reasoning.
- Simple copy or style adjustments, document organization, and low-risk checks with explicit steps: `gpt-6-luna` with `xhigh` reasoning.

This supersedes any earlier blanket rule to use Luna `max` for every task or `gpt-6.1-sol` `high` for every task. It applies to tasks started or resumed after this instruction; do not rerun completed tasks just to change models. Model selection does not change product goals or safety boundaries.
