# LatteNote 贡献指南

本文面向参与 LatteNote 开发、测试、设计走查和文档维护的贡献者，补充仓库级协作约定。产品范围、架构决策和验收条件仍以 `docs/` 中的设计文档为准。

## 开始之前

开始实现前，先确认改动所属范围：

- 产品与交互问题：阅读 `docs/项目目标与范围.md`、`docs/软件需求规格说明书.md`。
- 架构与数据问题：阅读 `docs/软件架构设计说明书.md`、`docs/软件详细设计说明书.md`。
- 前端实现：查看 Figma 原型、`src/frontend/` 和现有 Playwright 用例。
- 后端实现：查看 `src/backend/supabase/`、数据库迁移、RLS 测试和 Edge Function 单测。

源码目录固定如下：

- 前端源码、测试和配置放在 `src/frontend/`。
- 后端源码、迁移、策略和测试放在 `src/backend/`。
- 长期有效的项目文档放在 `docs/`。
- 临时截图、探针脚本和本地中间产物放在根目录 `temp/`，不得提交。

不要在源码、文档或配置中写入个人机器路径、部署地址、令牌、数据库密码或其他环境相关秘密。业务常量集中维护，其余位置通过引用或配置使用。

## 环境准备

需要 Node.js 22、npm 和 Git。后端数据库测试还需要 Docker Desktop，并通过 `npx` 使用 Supabase CLI。

从仓库根目录执行：

```powershell
node --version
npm --version
docker version
npx supabase --version
```

安装前端依赖：

```powershell
npm --prefix src/frontend ci
```

首次执行浏览器测试前安装 Chromium：

```powershell
npm --prefix src/frontend exec -- playwright install chromium
```

本地 Supabase 配置需要从安全示例创建环境文件：

```powershell
Copy-Item src/backend/supabase/functions/.env.example src/backend/supabase/functions/.env
```

填写当前本地环境的来源地址。`.env` 文件只保存在本地，不提交到 Git。

## 分支与提交

从最新的 `main` 创建短期分支，分支名前缀使用 `feat/`、`fix/`、`docs/`、`test/`、`chore/` 等：

```powershell
git switch main
git pull --ff-only
git switch -c feat/course-search
```

提交应保持单一目的，采用：

```text
type(scope): summary
```

示例：

```text
feat(materials): preserve course filter in URL
fix(tasks): restore completed task state
docs(hci): document sharing feedback states
test(e2e): cover private material visibility
```

避免把无关重构、格式化、文档修订和功能实现混在同一个提交中。产生多个不同目的时使用多个提交。

提交信息由 commitlint 校验。安装前端依赖时会通过 Husky 自动配置 `commit-msg` hook；如 hook 未生效，可重新执行 `npm --prefix src/frontend install` 或检查：

```powershell
git config --get core.hooksPath
```

预期值为 `.husky/_`。手动检查最近一次提交信息：

```powershell
src/frontend/node_modules/.bin/commitlint --config commitlint.config.js --edit .git/COMMIT_EDITMSG
```

## 实现约定

### 前端

- 使用 Vue 3 `<script setup lang="ts">`、TypeScript 和现有 Pinia store 模式。
- 复用 `src/frontend/src/components/` 和 `src/frontend/src/styles/` 中的组件与视觉令牌。
- 不新增图标包；优先扩展统一的 `AppIcon.vue`。
- 交互必须覆盖加载、空状态、失败反馈和恢复路径。
- 弹窗和抽屉需支持 Escape 关闭、焦点约束和关闭后的焦点返还。
- 桌面与移动端都要检查布局，不允许出现非预期横向滚动。
- 用户可见行为变化需要同步更新 Playwright 用例或说明无需新增用例的原因。

### 后端

- 数据库变更使用新的前向迁移，不修改已经发布的历史迁移。
- 新表、字段和访问路径必须同时考虑 RLS、列级 GRANT、约束和索引。
- 附件和敏感数据只能通过受权限校验的服务或 RPC 访问。
- 固定限制集中定义，测试覆盖允许、拒绝和失败分支。
- 不得对包含真实数据的环境执行 `supabase db reset`。

### HCI 与文档

- 交互决策说明对应的 HCI 原则、用户问题和取舍。
- 使用“收集资料 → 按课程找回 → 转为待办”等真实任务走查原型。
- 记录任务完成情况、误操作、空状态、失败反馈和改进结果。
- 涉及共享的改动同时验证个人空间与各小组的可见范围。
- 修改运行方式、目录职责或发布流程时，在同一变更中更新 `README.md`。
- 用户可见功能、配置、安全策略、兼容性或发布流程发生变化时，在 `CHANGELOG.md` 的 `Unreleased` 下记录。

## 验证要求

提交前至少执行与改动相关的检查。前端改动建议执行完整前端流程：

```powershell
npm --prefix src/frontend run format:check
npm --prefix src/frontend run lint
npm --prefix src/frontend run typecheck
npm --prefix src/frontend run test:e2e
npm --prefix src/frontend run build
```

Edge Function 单测：

```powershell
node --experimental-strip-types --test src/backend/supabase/functions/download-attachment/handler.test.ts
```

数据库测试与 lint：

```powershell
npx supabase start --workdir src/backend
npx supabase test db --workdir src/backend
npx supabase db lint --workdir src/backend --schema public,private --level warning --fail-on error
npx supabase stop --workdir src/backend
```

无法在本地运行某项检查时，应在 PR 中明确说明原因、已执行的替代验证和剩余风险。

## Pull Request

推送分支后向 `main` 提交 PR。PR 描述至少包含：

- 目的和用户问题。
- 主要实现与关键取舍。
- 实际执行的验证命令和结果。
- 界面改动的桌面与移动端截图或录屏。
- 数据或权限改动对个人、小组和失败路径的影响。
- 已知限制、后续工作及关联议题。

合并前检查：

- [ ] 分支与提交信息符合约定。
- [ ] 格式、Lint、类型检查和构建通过。
- [ ] 主要流程和回归场景已有测试或人工走查记录。
- [ ] 空状态、失败反馈、恢复路径和键盘操作已检查。
- [ ] 文档、配置和 README 已随行为变化同步更新。
- [ ] `CHANGELOG.md` 已记录需要发布说明的改动。
- [ ] 未提交秘密、本机路径或 `temp/` 内容。
- [ ] PR 的 GitHub Actions 检查全部通过。

## CI/CD 与发布

Pull Request 会触发前端质量、Playwright 流程、Edge Function 单测、数据库策略和 schema lint。`main` 的前端变更通过后会发布到 GitHub Pages。

Supabase 生产发布由 `Deploy Supabase` workflow 手动触发，所需 secrets 和 GitHub Environment 配置见 `README.md`。发布前确认迁移已评审、备份策略有效，并准备前向修复方案。

前端回滚选择上一份已验证提交重新运行部署 workflow。数据库回滚使用新的前向迁移修正 schema 或策略，不得重置生产数据库。
