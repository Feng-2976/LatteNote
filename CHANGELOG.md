# Changelog

本项目的重要改动记录在此文件中。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [Semantic Versioning](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- 增加项目目标、软件需求、软件架构和详细设计文档。
- 增加 Vue 3 交互原型，覆盖本周、课程资料、待办和小组协作流程。
- 增加桌面与移动端 Playwright 核心任务测试。
- 增加 Supabase schema、RLS、Storage 策略、数据库测试和附件下载 Edge Function。
- 增加前端质量、浏览器流程、Edge Function、数据库策略与 schema lint 的 GitHub Actions 检查。
- 增加 GitHub Pages 前端部署和手动触发的 Supabase 生产发布流程。
- 增加 `CONTRIBUTING.md`、commitlint、Husky `commit-msg` hook 和本变更日志。

### Changed

- README 补充前端运行、后端启动、测试、CI/CD、发布与回滚说明。
- 前端路由支持通过 `VITE_BASE_PATH` 部署到 GitHub Pages 子路径，并提供 SPA 404 回退。

### Security

- 附件通过用户 JWT、RLS 和私有 Storage Bucket 访问。
- 部署凭据与来源配置通过 GitHub Environment secrets 注入，不写入仓库。

### Known limitations

- 前端仍使用 `localStorage` 中的演示数据，尚未连接 Supabase 认证和数据接口。
- 小组邀请、接受邀请、远端搜索和多人实时同步尚未实现。

## [0.1.0] - 2026-12-08

### Added

- 建立 LatteNote 项目初始仓库。
