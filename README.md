# LatteNote

LatteNote 是面向高校学生的课程资料、个人待办与小组协作工具。仓库包含可运行的 Vue 3 交互原型、项目设计文档和 Supabase 后端基础实现。原型依据 [Figma 初步设计](https://www.figma.com/proto/Sm75WOQItBPRn6it0nmJSb/%E8%B5%84%E6%96%99%E5%BE%85%E5%8A%9E%E6%95%B4%E7%90%86app?node-id=3-89&starting-point-node-id=3%3A89&page-id=0%3A1) 实现，当前使用本地演示数据，尚未连接 Supabase。

开发环境、分支策略、提交规范、测试矩阵和 PR 检查清单见 [CONTRIBUTING.md](CONTRIBUTING.md)。版本级改动记录见 [CHANGELOG.md](CHANGELOG.md)。

## 文档

- [项目目标与范围](docs/项目目标与范围.md)说明产品定位及核心场景。
- [软件需求规格说明书](docs/软件需求规格说明书.md)定义首版功能边界、权限规则和验收条件。
- [软件架构设计说明书](docs/软件架构设计说明书.md)记录首版技术栈、组件边界、数据访问和部署设计。
- [软件详细设计说明书](docs/软件详细设计说明书.md)定义资源 API、RPC、附件访问流程、领域类型、类图和数据约束。
- [贡献指南](CONTRIBUTING.md)说明协作流程、实现规范、验证要求和交付清单。
- [变更日志](CHANGELOG.md)记录用户可见功能、配置、安全与发布流程变化。

## 目录

| 路径                                                  | 职责                                             |
| ----------------------------------------------------- | ------------------------------------------------ |
| `README.md`                                           | 项目入口、运行命令、模块范围和部署说明           |
| `CONTRIBUTING.md`                                     | 开发协作、分支提交、测试和 PR 规范               |
| `CHANGELOG.md`                                        | 按版本记录新增、变更、修复和安全相关改动         |
| `docs/`                                               | 范围、需求、架构和详细设计                       |
| `src/frontend/`                                       | Vue 3 + TypeScript + Vite 交互原型及前端构建配置 |
| `src/frontend/src/components/`                        | 应用壳、周历、资料卡、任务行、弹窗和详情抽屉     |
| `src/frontend/src/views/`                             | 本周、课程资料、待办与小组页面                   |
| `src/frontend/src/stores/`                            | Pinia 演示状态及 `localStorage` 持久化           |
| `src/frontend/src/styles/`                            | 视觉令牌、基础样式和响应式布局                   |
| `src/frontend/e2e/`                                   | Playwright 桌面与移动端核心任务走查              |
| `src/backend/supabase/migrations/`                    | PostgreSQL schema、RLS、RPC、Storage 策略        |
| `src/backend/supabase/tests/`                         | pgTAP 数据库与权限测试                           |
| `src/backend/supabase/functions/download-attachment/` | 私有附件下载 Edge Function 及其单元测试          |
| `src/backend/supabase/config.toml`                    | 本地 Supabase 项目、私有 Bucket 和函数配置       |

## 当前后端范围

- 已建立 14 张业务表、索引、跨表约束、RLS 和列级写入权限。
- 已实现 `prepare_material_attachment`、`finalize_material`、`cancel_material_draft` 和 `set_material_shares`。
- 已实现 `download-attachment`：在用户 JWT 与 RLS 下解析附件，再从私有 `material-files` Bucket 返回文件。
- 附件上限为 20 MiB，允许照片、PDF、纯文本、Word 和 PowerPoint；限制集中定义于迁移中的 `private.is_allowed_material_file` 与 `src/backend/supabase/config.toml`。
- `create_material`、`create_material_draft`、搜索、小组邀请和任务相关 RPC 仍待实现；当前可先使用受 RLS 和列级 GRANT 约束的表接口完成基础验证。

## 当前前端原型

- 提供 `/week`、`/materials`、`/tasks` 和 `/groups/:groupId?` 四个路由。
- 覆盖周切换、课程与截止事项查看、资料搜索和筛选、新增资料、可见范围调整、资料转待办、个人与小组任务状态、创建小组和重置演示数据。
- 桌面端使用固定侧栏、周历和瀑布式资料卡；窄屏切换为顶部导航、日期条、日程卡和底部弹层。
- 演示数据集中定义于 `src/frontend/src/data/mockData.ts`，交互状态保存在浏览器 `localStorage`。侧栏的“重置演示数据”可恢复初始状态。
- Supabase 登录、真实文件上传、远端搜索、多人实时同步和权限校验尚未接入前端。

## 环境准备

需要 Node.js 22、npm、Docker Desktop 和已启动的 Docker 引擎。Supabase CLI 通过 `npx` 使用，无需全局安装。

```powershell
docker version
npx supabase --version
```

Edge Function 的 Web 来源通过环境变量注入。复制示例并替换为当前前端来源：

```powershell
Copy-Item src/backend/supabase/functions/.env.example src/backend/supabase/functions/.env
```

`src/backend/supabase/functions/.env` 仅用于本地环境，不纳入版本控制。

## 本地运行

### 前端原型

从干净检出开始，在仓库根目录执行：

```powershell
Set-Location src/frontend
npm install
npm run dev
```

Vite 默认通过 `http://127.0.0.1:5173` 提供应用。停止开发服务器后返回仓库根目录：

```powershell
Set-Location ../..
```

类型检查、生产构建和本地预览：

```powershell
npm --prefix src/frontend run typecheck
npm --prefix src/frontend run lint
npm --prefix src/frontend run format:check
npm --prefix src/frontend run build
npm --prefix src/frontend run test:e2e
npm --prefix src/frontend run preview
```

构建产物输出到 `src/frontend/dist/`，由 Vite 根据源码生成，不纳入版本控制。

前端依赖安装会同时初始化根目录的 Husky hook。提交信息按 Conventional Commits 格式校验，示例为 `feat(materials): preserve course filter in URL`。

首次运行浏览器测试前安装 Chromium：

```powershell
npm --prefix src/frontend exec -- playwright install chromium
```

### Supabase 后端

从仓库根目录启动 Supabase：

```powershell
npx supabase start --workdir src/backend
```

启动后可访问本地 API、Studio 和邮件收件箱。具体端口、匿名键和服务角色键由 `npx supabase status --workdir src/backend` 输出；密钥只用于当前本地环境。

本地 Functions 可由已在运行的 Edge Runtime 提供。修改函数或来源配置后，可显式重启函数服务：

```powershell
npx supabase functions serve download-attachment --workdir src/backend --env-file src/backend/supabase/functions/.env
```

停止本地服务：

```powershell
npx supabase stop --workdir src/backend
```

## 验证

函数单元测试：

```powershell
node --experimental-strip-types --test src/backend/supabase/functions/download-attachment/handler.test.ts
```

数据库测试：

```powershell
npx supabase test db --workdir src/backend
```

数据库 lint：

```powershell
npx supabase db lint --workdir src/backend --schema public,private --level warning --fail-on error
```

重置本地数据库并重放全部迁移：

```powershell
npx supabase db reset --workdir src/backend
```

当前检查结果：数据库测试 31/31 通过，Edge Function 单元测试 8/8 通过，数据库 lint 无错误。真实本地链路已验证附件上传、发布、下载、无权限拒绝和草稿清理。

## CI/CD

- `.github/workflows/ci.yml` 在 Pull Request 和 `main` 推送时检查前端格式、Lint、类型、生产构建、Playwright 核心流程、Edge Function 单元测试、数据库 RLS/Storage 测试及 schema lint。
- `.github/workflows/deploy-frontend.yml` 在 `main` 的前端变更通过后构建静态站点并发布到 GitHub Pages。
- `.github/workflows/deploy-supabase.yml` 为手动触发的生产发布，依次链接托管项目、推送迁移、同步 Edge Function secrets 并部署 `download-attachment`。

GitHub 仓库需在 `Settings → Pages` 中将 Source 设置为 GitHub Actions。前端构建通过 `VITE_BASE_PATH` 注入仓库子路径，生成 `404.html` 作为 Vue Router 的 SPA 回退页。

Supabase 生产发布使用名为 `production` 的 GitHub Environment，并配置以下 Actions secrets：

- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_PASSWORD`
- `WEB_APP_ORIGINS`

## 发布与回滚

托管环境发布前先链接项目，再推送迁移：

```powershell
npx supabase link --workdir src/backend --project-ref "$SUPABASE_PROJECT_REF"
npx supabase db push --workdir src/backend
```

发布 Edge Function 时通过托管项目配置注入 `WEB_APP_ORIGINS`，并在推送前核对 Bucket 和函数配置：

```powershell
npx supabase functions deploy download-attachment --workdir src/backend
```

已发布环境的回滚使用新的前向迁移修正 schema 或策略。不得对包含真实数据的环境执行 `db reset`。前端通过 GitHub Pages 部署记录保留历史构建，可在失败时重新运行上一份已验证提交的 Deploy frontend workflow。
