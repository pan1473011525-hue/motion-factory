# 中国地图构建与 macOS 内部测试包验收记录

验收日期：2026-08-14。

## 通道隔离

- 正式发布：只接受干净 `main`，测试槽必须为 `null`，受控地图数据须重新验证原始包；构建证明 `releaseChannel: formal`。
- macOS 地图内部测试：只允许 `darwin-arm64`、官方来源测试槽和显式双环境变量；构建证明 `releaseChannel: internal-china-map-test`。
- `afterPack` 与 `verify-package` 都根据目标通道复核证明；内部测试证明不能通过正式校验。
- 已移除公钥、私钥、Ed25519 和导出前批准能力，构建证明只记录来源/数据哈希及 `production-asset-final-film-review-required`。

## 实际 Mac 包结果

- 命令：`pnpm package:dmg:china-map-test`。
- 产物：`release/Motioner-1.5.1-arm64-china-map-test.dmg`。
- 大小：`281784066` 字节。
- SHA-256：`85ad4f245b7d726cad404cc56c083363cb676083962f8fbefc206c487dea412c`。
- 包内关键文件：9 项通过存在性、非空、可执行权限和 SHA-256 检查。
- Headless Chrome 与 Remotion compositor：全目录固定指纹通过。
- 包内 App E2E：真实导出 90 帧 PNG RGBA，`960×720`、30 fps，验证通过。
- 真实 App 界面：左侧模板库显示独立“地图”分类，“中国省级行政区地图”在“全部”中置顶；模板布局面板包含 9 种视图/模块和固定 34 项省级模块选择器。
- 视觉回归：9 种视图/模块静帧逐张通过；三画幅 × 三动画 × 三帧共 27 图两轮逐字节一致，manifest SHA-256 为 `3ba3ce518ec2f6d5aa8151453b8919d51ae7ece3fd67d860098361da496f81bf`。
- 自动检查：ESLint 0 错误（1 个既有 warning）、TypeScript 0 错误、Vitest 48 文件 / 171 项通过。
- 导出 sidecar：`workflow=final-film-legal-review-after-compositing`、`assetStatus=production-asset`、`visualWatermarkApplied=false`、活动省级单位与统一模块坐标系统已记录、9 类锁定要素完整。
- DMG：`hdiutil verify` 通过。
- 签名状态：未签名、未公证，仅供当前内部测试。

Windows 地图包不属于本阶段验收范围；正式 Windows 发布规则保持不变。
