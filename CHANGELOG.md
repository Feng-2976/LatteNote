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
- 增加资料编辑与封面管理、任务评论跟进（作者编辑/撤回、两步确认）。
- 增加任务详情进度标签，点击按「未开始→进行中→已完成」循环切换。
- 增加个人库自动收录他人分享与固定「他人分享」课程分类。

### Changed

- README 补充前端运行、后端启动、测试、CI/CD、发布与回滚说明。
- 前端路由支持通过 `VITE_BASE_PATH` 部署到 GitHub Pages 子路径，并提供 SPA 404 回退。
- 资料库卡片定位化：统一 16:10 封面槽、封面/标题/单行 meta 三层卡片、等高网格与下划线式类型 tab。
- 课程与小组语义解耦：课程为私人分类轴、小组为可见范围轴，他人课程以只读出处呈现。
- 待办二级筛选跟随标签（个人按课程、小组按小组），筛选空状态精简为「暂无待办」。
- 新增资料表单渐进披露：核心字段首屏、选填项折叠，内容块统一浅底分组。
- 资料详情 meta 行仅保留「#标签」（不再显示加入时间），间距贴近下方分割线；文字预览槽高度随内容自适应、顶对齐。

### Fixed

- 转待办在来源无截止时间时不再预填当前时间；关闭态侧栏/抽屉不再可聚焦或被读屏暴露；空状态文案改为指引下一步操作。

### Security

- 附件通过用户 JWT、RLS 和私有 Storage Bucket 访问。
- 部署凭据与来源配置通过 GitHub Environment secrets 注入，不写入仓库。

### Known limitations

- 前端仍使用 `localStorage` 中的演示数据，尚未连接 Supabase 认证和数据接口。
- 小组邀请、接受邀请、远端搜索和多人实时同步尚未实现。

## [0.1.0] - 2026-12-08

### Added

- 建立 LatteNote 项目初始仓库。
