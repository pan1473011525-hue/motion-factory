# Motioner 项目指令

## 正式打包

- 正式打包的唯一规则来源是 `docs/RELEASE_PACKAGING.md`；执行前必须完整阅读该文档以及与目标平台相关的现有文档。
- 只允许从已合并、已提交且 `git status --short` 无跟踪文件改动的 `main` 构建正式安装包。不得把未提交改动或功能分支当作正式版本源。
- 打包前必须运行 `pnpm check`。不得跳过 ESLint、TypeScript 或 Vitest，也不得仅凭命令退出成功判断安装包可用。
- macOS 正式交付物仅为 Apple Silicon arm64 DMG；使用 `pnpm package:dmg`，并确认包内离线资源校验、打包应用导出 E2E 与 `hdiutil verify` 全部通过。
- Windows 正式交付物仅为 x64 NSIS Installer；使用 `pnpm package:win`。不得把 portable、zip、`win-unpacked`、blockmap 或 builder 临时文件作为交付物。
- 两端必须携带目标平台的 Headless Chrome、Remotion compositor、FFmpeg、FFprobe 和 Remotion bundle，运行时不得下载依赖或依赖用户已安装的软件。不得混用 macOS 与 Windows 原生二进制。
- Windows 安装包在 macOS 上交叉构建时，只能认定结构与完整性通过；必须明确说明仍需 Windows 10/11 x64 真机完成安装、启动、导出和卸载验收。
- 未配置代码签名与公证时，必须明确标注包未签名；不得把未签名包描述为可直接公开分发的已签名正式包。
- 构建完成后清理本次产生的展开目录、blockmap 和 builder 临时文件，但不得未经确认删除历史正式安装包或用户资产。
- 最终交付报告必须列出版本、平台、架构、绝对路径、文件大小、SHA-256、完整性结果、E2E/真机状态和签名状态。签名后必须重新计算哈希。

## 仓库安全

- `release/`、`vendor/` 中忽略的运行时与安装包不提交 Git。
- 不得未经用户明确要求合并、推送、打标签或删除历史产物；用户明确授权的操作除外。
