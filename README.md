# Astraloom

先读[产品总纲](PRODUCT.md)。Astraloom 用本人确认的现实材料建立沙盘，支持 30 或 90 天的近期推演、1 至 5 年的长期观察，以及用后续回访校准下一次推演。

## 本地启动

使用 Node.js 22.12 或更新的受支持版本，在仓库根目录运行以下命令。

```sh
npm ci
cp -n .env.local.example .env.local
npm run dev
```

打开 http://localhost:3000 。验证登录、存储、回访和删除时，需要先启动 Supabase、应用数据库迁移，并在本机环境文件中填写与该实例匹配的配置。[数据库设置](SUPABASE_SETUP.md) · [双账号验收步骤](docs/E2E_ACCEPTANCE.md)

## 目录

| 位置 | 内容 |
| --- | --- |
| src/app | 页面、账户入口及 HTTP 接口 |
| src/components | 正式沙盘、长期轨和共享界面 |
| src/lib | 现实输入、推演引擎、结果投影、授权及持久化 |
| supabase/migrations、supabase/tests | 数据库版本与回归检查 |
| [docs](docs/README.md) | 接口、数据、验收和历史记录的导航 |

## 提交前检查

```sh
npx playwright install chromium
npm test
npm run lint
npm run type-check
npm run build
```

服务端密钥只放在本地环境文件或部署平台的秘密配置中。发布前按[接口约定](docs/API_CONTRACTS.md)、[数据约定](docs/DATA_CONTRACTS.md)和[验收记录](docs/E2E_ACCEPTANCE.md)检查对应变更。
