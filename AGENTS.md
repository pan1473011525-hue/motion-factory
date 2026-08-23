# Motioner 项目指令

## 正式打包

- 正式打包的唯一规则来源是 `docs/RELEASE_PACKAGING.md`；执行前必须完整阅读该文档以及与目标平台相关的现有文档。
- 只允许从已合并、已提交且 `git status --short` 连同未跟踪文件均完全为空的 `main` 构建正式安装包。不得把未提交改动或功能分支当作正式版本源。
- 不得绕过 `release:preflight:mac` / `release:preflight:win`；安装包必须携带并通过校验 `china-map-build-attestation.json`。正式打包环境中即使值为 `0` 也不得出现 `MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD`。
- 打包前必须运行 `pnpm check`。不得跳过 ESLint、TypeScript 或 Vitest，也不得仅凭命令退出成功判断安装包可用。
- macOS 正式交付物仅为 Apple Silicon arm64 DMG；使用 `pnpm package:dmg`，并确认包内离线资源校验、打包应用导出 E2E 与 `hdiutil verify` 全部通过。
- Windows 正式交付物仅为 x64 NSIS Installer；使用 `pnpm package:win`。不得把 portable、zip、`win-unpacked`、blockmap 或 builder 临时文件作为交付物。
- 两端必须携带目标平台的 Headless Chrome、Remotion compositor、FFmpeg、FFprobe 和 Remotion bundle，运行时不得下载依赖或依赖用户已安装的软件。不得混用 macOS 与 Windows 原生二进制。
- Headless Chrome 与 Remotion compositor 必须通过 `scripts/offline-runtime-integrity.mjs` 的全目录指纹校验；不得用只检查入口文件、版本号或少数 DLL 的方式替代，也不得为通过构建而临时修改固定指纹。依赖升级必须同时更新受控来源、固定哈希、测试和打包文档。
- Windows 安装包在 macOS 上交叉构建时，只能认定结构与完整性通过；必须明确说明仍需 Windows 10/11 x64 真机完成安装、启动、导出和卸载验收。
- 未配置代码签名与公证时，必须明确标注包未签名；不得把未签名包描述为可直接公开分发的已签名正式包。
- 构建完成后清理本次产生的展开目录、blockmap 和 builder 临时文件，但不得未经确认删除历史正式安装包或用户资产。
- 最终交付报告必须列出版本、平台、架构、绝对路径、文件大小、SHA-256、完整性结果、E2E/真机状态和签名状态。签名后必须重新计算哈希。

## 仓库安全

- `release/`、`vendor/` 中忽略的运行时与安装包不提交 Git。
- 不得未经用户明确要求合并、推送、打标签或删除历史产物；用户明确授权的操作除外。

## 中国地图合规

- 涉及中国地图、行政区域或主权表达的开发，必须先完整阅读 `docs/CHINA_MAP_COMPLIANCE.md`，并以中华人民共和国现行法律法规和自然资源主管部门要求为唯一合规基准。
- 禁止把第三方 GeoJSON、境外地图、抓取数据、来源不明 SVG 或未经明确嵌入/再分发授权的官方数据加入产品、测试快照或安装包。
- 中国地图国界、县级以上行政区域界线和主权相关要素必须作为不可编辑数据处理；用户不得编辑节点、改写路径、替换来源或单独移动边界内部组成部分。中国全图必须完整表示台湾省、南海诸岛、钓鱼岛及其附属岛屿等法定必备表达，不得通过取景或图层压盖使其缺失。
- 只有通过 `packages/china-map-data` 合规数据包校验的数据才可注册到模板或 Composer。来源、审图号、有效日期、SHA-256、授权凭证和使用范围缺一不可。
- Motioner 必须直接导出无水印、可正常合成的地图动画素材；不得设置导出前签名、批准凭证或“审核后返回软件二次导出”的工作流。
- 每次地图导出的 `.motioner.json` 必须记录权威来源、底图审图号、源响应/源文件哈希、运行底图哈希、数据包指纹、当前内容指纹、9 类锁定要素，并标明最终成片需要法务审核。软件输出本身不得被描述为已经通过最终成片审核。
- 通过校验的中国全图和 34 个省级独立地图可以作为“不可变地图模板快照”进入自由 Composer；允许对整个地图模块做位置、等比显示、旋转、透明度、时序和整体动效编排，并允许整体显示或隐藏行政区名称图层，但行政区边界路径、法定名称文本、来源和审图号必须保持只读。隐藏名称不得隐藏边界、来源或审图号，且必须写入内容指纹和导出追溯。Composer 导出必须逐图层记录地图内容指纹、整体变换和时序。
- 模板库和自由 Composer 左侧组件库都必须单列“地图”分类，并同时提供中国全图模板和 34 个省级行政单位独立模板；Composer 中点击地图卡片应居中创建，拖放应按落点创建不可变模板快照。独立省级模板允许自动取景铺满，但必须渲染该行政区域官方来源路径的全部组成部分；全国模板的省级模块另保留“全图坐标”取景，供无缝拼接。
- Composer 选中地图快照时，右侧基础设置必须复用对应地图模板清单中的内容、样式、布局与动画字段；编辑值只写入该图层的 `templateProps`，不得开放或改写模板 ID、行政边界路径、法定名称文本、来源、审图号和数据指纹字段。
- 软件制作阶段不等待对外授权或地图审核咨询。可用 `china-map:prepare-development` 生成天地图官方来源测试槽，完成编辑、正常出片和 macOS 内部安装包测试；该槽不得冒充受控正式数据，也不得进入正式发布包。
- 制作人员在 Motioner 导出地图动画后直接合成最终影片；法务审核的是合成后的完整最终成片。法务通过后直接发布，不要求回到 Motioner 修改、签发或二次导出。最终发布责任和依法需要的送审流程由法务部门执行。
- 改动中国地图渲染、动画、布局或 Remotion 管线后，必须在测试槽中运行 `pnpm visual:china-map-determinism`，要求两轮 27 张 PNG 逐字节一致并由多模态目视检查；正式发布前仍须清除测试槽并通过普通 `pnpm build`。
- 当前地图功能测试阶段只打包 macOS arm64，使用 `pnpm package:dmg:china-map-test`。该包必须标识为 `internal-china-map-test`，真实启动包内运行时导出 90 帧透明 PNG，并验证最终成片法务追溯 sidecar；不得把它当作正式发布包。Windows 地图测试不属于当前阶段完成条件。
- 内部法务真实数据安装后，必须设置 `MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE` 并运行 `pnpm visual:china-map-authorized-determinism`；开发候选确定性结果不能替代真实受控数据的 27 图重复渲染与目视验收。
