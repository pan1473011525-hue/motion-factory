# Motioner 正式打包规则

本文档固化 Motioner 的正式发布约定。仓库根目录 `AGENTS.md` 要求所有后续 Codex 任务在打包前阅读并遵守本文档。

## 1. 支持目标与正式交付物

| 平台 | 架构 | 唯一正式交付物 | 默认文件名 |
| --- | --- | --- | --- |
| macOS | Apple Silicon arm64 | DMG | `release/Motioner-<version>-arm64.dmg` |
| Windows | x64 | NSIS Installer | `release/Motioner-<version>-x64-windows-installer.exe` |

不交付 macOS `.app` 展开目录，也不交付 Windows portable、zip、`win-unpacked`、blockmap、builder 配置或下载缓存。展开目录只可用于构建期验证。

## 2. 发布前提

1. 只有用户明确要求正式打包时才执行发布流程。
2. 待发布代码必须已经提交并合并到 `main`；`git status --short --untracked-files=all` 必须完全为空。
3. `package.json` 的版本号就是产物版本。需要改版本时，应先单独提交版本变更，再打包。
4. 运行 `pnpm check`，要求 ESLint、TypeScript 和 Vitest 全部通过。既有 warning 可以如实记录，但不得隐藏新错误。
5. 检查目标平台离线运行时来源、固定版本和全目录指纹。镜像只能作为下载入口，实际对象必须与项目固定哈希一致；只检查主程序、版本号或少数 DLL 不算通过。
6. `pnpm build` 必须通过中国地图预检：未安装授权数据时确认模板保持禁用；已安装时必须设置 `MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE`，重新校验受控源 SVG、凭证、运行时图形和法规策略期限。地图素材直接无水印正常出片，并通过 `.motioner.json` 交接最终成片法务审核信息。
7. `packages/china-map-data/development/dataset.json` 必须为 `null`。`MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD=1` 只供本机软件开发，不得出现在 DMG、NSIS 或任何正式打包命令中。
8. `package:dmg` 和 `package:win` 会先运行不可跳过的正式发布预检：硬校验当前为 `main`、Git commit 有效、工作区连同未跟踪文件完全干净、目标架构固定，且开发候选数据和开发构建环境变量均不存在。包含授权地图时还会再次校验 `MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE` 指向的受控原始数据包。
9. 正式发布预检生成 `china-map-build-attestation.json`，记录 Git commit、目标平台、地图启用状态、合规策略版本和授权数据包哈希/指纹。该文件必须随应用进入 Resources，并在 `afterPack` 阶段绑定当前 Git commit、再次核对 main/干净工作区/测试槽，再由包完整性校验复核；即使直接调用 `electron-builder`，缺失、旧 commit、目标不匹配或声明矛盾也会失败。

开发机需要时可先设置项目约定的工具路径：

```bash
export PATH="/Users/monarch/.local/bin:/Users/monarch/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:$PATH"
```

## 3. macOS arm64 正式包

执行：

```bash
pnpm package:dmg
```

该命令必须完整执行 `pnpm build`、electron-builder DMG、`pnpm verify:package:mac` 与 `pnpm test:package-e2e`。验证要求：

- `Motioner.app` 主程序、图标、ASAR、Headless Chrome、Remotion compositor、FFmpeg、FFprobe、离线 Remotion bundle和中国地图构建证明共 9 项存在、非空且可执行项权限正确。
- Headless Chrome 完整目录必须为 17 个文件、202108564 字节、指纹 `c425d498e25a3d951b04f1a9e55960960cc6206dbd53af23d97cdebb97cabc19`；electron-builder 包内 Remotion compositor 目录必须为 13 个运行文件、17700295 字节、指纹 `8f9629a428245f0f40c1aff008f92fd7c483e854be9e8ab22dfebb6a2afef1da`。上游包中的 `README.md` 和 `index.d.ts` 会由 electron-builder 确定性剔除，不属于运行时；除此之外出现缺失、增改、符号链接或特殊文件均失败。
- 打包应用真实启动包内运行时，生成三段 H.264/75 帧 E2E 输出并通过 codec、帧率、Rec.709 和分段清单校验。
- 对最终 DMG 运行 `hdiutil verify release/Motioner-<version>-arm64.dmg`。
- 记录最终 DMG 的字节数和 SHA-256。

完成验证后，清理本次构建产生的 `release/mac-arm64`、当前版本 DMG blockmap、`latest-mac.yml`、`.icon-icns` 和 builder 临时文件；保留 DMG 与 `Motioner-integrity.json`。历史正式包属于用户资产，未经确认不得删除。

### macOS 中国地图内部测试包

地图功能开发阶段只测试 macOS arm64，不把 Windows 作为当前完成条件。先生成并目视验证官方来源测试快照，再执行：

```bash
pnpm china-map:prepare-development -- --for-internal-development
pnpm visual:china-map-determinism
pnpm package:dmg:china-map-test
```

该命令生成 `Motioner-<version>-arm64-china-map-test.dmg`，构建证明的 `releaseChannel` 必须是 `internal-china-map-test`。包内应用会真实导出 90 帧透明 PNG，校验 RGBA、帧数以及 `.motioner.json` 中的最终成片法务追溯对象。此通道允许功能分支和脏工作区，只用于当前内部测试；`afterPack` 和包验证器会拒绝把它当作 `formal`。它不是正式发布包，不得改名冒充正式 DMG。

正式发布前必须运行 `pnpm china-map:clear-development`，恢复测试槽为 `null`，再按本文件的正式流程从干净 `main` 构建。

## 4. Windows x64 正式包

执行：

```bash
pnpm package:win
```

该命令已经串联：

1. `pnpm prepare:win`：准备固定版本的 Windows x64 离线运行时。
2. `pnpm build`：再次执行质量检查并构建 Remotion/Electron 应用。
3. electron-builder x64 NSIS：生成唯一正式安装器。
4. `pnpm verify:package:win:installer`：校验 8 个关键文件、两套运行时全目录指纹、中国地图正式构建证明、MZ/PE 签名与安装器 SHA-256。
5. `pnpm clean:package:win`：清理 `win-unpacked`、blockmap 与 builder 中间文件。

固定离线资源：

- Remotion compositor `4.0.507`：完整目录 29 个文件、49821927 字节、指纹 `a4ad229638378733532660d5c7ccaf8fd8defd32ab7dd6705797c424c0d38ed6`。
- Chrome for Testing Headless Shell `149.0.7790.0`：完整目录 291 个文件、282143444 字节、指纹 `98790f11875b8af1d8232602f9eae7d91f0a101f9f688b96c78618ca55155fb8`。
- `dist/remotion` 离线 bundle。

上述指纹由每个普通文件的规范相对路径、字节数和 SHA-256 排序后再次计算 SHA-256。升级 Chrome、Remotion 或替换任何依赖文件时，必须从受控上游重新核验并有意更新 `scripts/offline-runtime-integrity.mjs` 与本节；不得为通过打包而临时放宽或删除断言。

应用运行时不得联网下载渲染依赖，也不得要求用户安装 Chrome、FFmpeg、FFprobe 或 Remotion。Windows 原生二进制不得从打包机的 `process.arch` 推断，必须按目标 `win32-x64` 选择。

macOS 交叉构建通过只代表包结构、目标架构、关键文件和安装器完整性通过，不能代替 Windows 10/11 x64 真机验收。真机必须覆盖安装/卸载、快捷方式、自选路径、应用启动、中文和空格路径、项目打开/保存以及各格式真实导出；调试时可先运行 `pnpm package:win:dir`，再在 Windows 上运行 `pnpm test:package-e2e` 和 `pnpm verify:package:win`。

## 5. 签名、公证与校验和

- 没有 Apple Developer ID、Hardened Runtime 与 Notarization 时，macOS 包必须标为未签名测试/自用包。
- 没有 Authenticode 证书时，Windows 包必须标为未签名，且应提示可能触发 SmartScreen。
- 签名或公证会改变文件内容，必须在全部签名步骤完成后重新计算 SHA-256。
- 最终在 `release/SHA256SUMS.txt` 中记录本次正式 DMG 与 EXE 的哈希；更新同名条目，不覆盖无关历史条目。

## 6. 清理边界

可以清理本次构建产生的以下中间物：

- `release/mac-arm64/`
- `release/win-unpacked/`
- 当前版本 `*.blockmap`
- `release/.icon-icns/`、`release/.icon-ico/`
- `release/builder-debug.yml`、`release/builder-effective-config.yaml`
- `release/latest-mac.yml`、`release/latest.yml`

不得把整个 `release/` 目录作为清理目标。不得未经确认删除历史 DMG、EXE、完整性报告、校验和清单或其他用户资产。

## 7. 最终交付报告

每个平台逐项报告：

- ✅/❌ 构建结果
- 产品版本、平台与架构
- 安装包绝对路径
- 文件字节数或易读大小
- SHA-256
- 离线资源完整性结果
- macOS 包内 E2E 与 DMG 校验结果，或 Windows 真机 E2E 状态
- 代码签名、公证/SmartScreen 状态
- 未完成的实机验收或发布阻断项

命令成功不等于验收成功；必须核对最终文件本身及完整性报告。
