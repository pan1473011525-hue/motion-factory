# Motioner 审查修复交接文档(供 Codex 测试)

> 本文档给接手测试的 Codex 使用。Codex 是多模态,可以直接「看」视觉回归工具渲染出的 PNG 静帧来判断视觉改动是否正确。
> 配套阅读:`README.md`(能力清单/命令)、`docs/ARCHITECTURE.md`(架构)、`docs/TEMPLATE_DEVELOPMENT.md`(模板协议)、`docs/HANDOFF.md`(历史交接)。

---

## 0. 一句话任务

上一阶段对 Motioner 做了一轮代码审查,修复了 **P0(安全)/ P1(健壮性 + 画面正确性)/ P2(适配性)** 共 4 个 commit,全部在分支 **`fix/p0-p1-audit`**,**尚未合并 main**。

Codex 的任务是**验证这些改动**——先跑自动检查,再用多模态能力看渲染静帧,逐项确认视觉类改动正确,最后给出验收结论(哪些通过、哪些有问题)。

---

## 1. 分支与提交

```bash
git checkout fix/p0-p1-audit
git log --oneline main..HEAD
```

| commit | 内容 |
|---|---|
| `56e84d7` | P0 素材路径安全 + P1 画面正确性 + P1 健壮性 |
| `50ebc31` | P2 代码正确性(contentEasing / lottie 枚举 / template 默认值 / 文档计数) |
| `b33fb92` | P2 S1 退场 + S3 竖屏/方形适配 |
| `1cce711` | P2 S2 深底数据卡样式预设生效 |

---

## 2. 改动清单(改了什么、为什么、怎么验)

### 2.1 P0 —— 素材路径安全(commit `56e84d7`)

- 新增 `src/main/asset-policy.ts`:`assertSafeAssetPath()` 校验素材路径必须是**绝对路径**且扩展名属于**媒体/字体白名单**(png/jpg/jpeg/webp/gif/tif/tiff/svg/mov/mp4/m4v/webm/ttf/otf/woff/woff2 + 音频预留)。
- 接入 `src/main/index.ts` 的 `prepareProjectForRender`(渲染)与 `assets:collect`(收集复制),封堵「打开恶意 `.mfxproj` 后把任意本地文件(私钥/配置)复制或经本地素材服务器读出」。
- **验证方式**:单测 `src/main/asset-policy.test.ts`(4 项,覆盖合法扩展名/拒绝非媒体/拒绝相对路径);无法视觉验证。

### 2.2 P1 —— 画面正确性(commit `56e84d7`,**需视觉验证**)

| 项 | 文件 | 改动 | 验证重点 |
|---|---|---|---|
| P1a | `src/remotion/generated/scanline-annotate.tsx` | 布局改用画布宽高(修默认画布下取景框缩左上角)、字号乘 unit、删英文占位页与 0.96 深底 | 默认 16:9 下取景框**居中**、背景**透明** |
| P1b | `src/remotion/generated/sepia-album.tsx` | 删不透明纸纹底、标题改暖白 | 背景**透明**(原为不透明米黄底) |
| P1c | `src/composer/runtime.tsx` + `registry.ts` | 移除 vintage-filter 的 `mixBlendMode`,改普通 alpha 半透明叠加 | Composer 里叠加后无异常、预览/导出一致 |

### 2.3 P1 —— 健壮性(commit `56e84d7`,**代码审查验证**)

- 新增 `src/main/render-errors.ts`(`RenderUserError`),`render-worker.ts` 的 `shouldRetryRender` 从「中文文案正则」改为 `instanceof` 判断,15 处校验/用户/环境类 throw 改 `RenderUserError`(不重试),仅瞬时故障重试一次。
- `createAssetServer` 补齐 Range 边界(suffix-range/clamp/416/HEAD/非普通文件 404)+ `createReadStream` error 监听 + `runBinary` child error 监听。

### 2.4 P2 代码正确性(commit `50ebc31`)

- `src/composer/registry.ts`:`componentsWithContentAnimation` 补齐 `list-reveal/card-stack/skeleton-reveal`(检查器可为它们编辑内容曲线)。
- `src/composer/lottie-assets.ts` + `registry.ts`:lottie `assetId` 由自由字符串改为 `z.enum`,非法值在 schema 校验阶段失败而非静默降级。
- `registry.ts`:template 组件 `defaultProps.templateProps` 改用 stat-counter 默认值(消除危险默认值)。
- README / ARCHITECTURE / USER_GUIDE 计数更新(56 模板 / 22 组件)。

### 2.5 P2 S1 —— 退场(commit `b33fb92`,**需视觉验证**)

- `src/remotion/primitives.tsx` 的 `AlphaSurface` 集中加 fixed-edges 退场段:最后 `edgeFrames`(默认 18 帧)整体淡出。所有 34 个 generated 模板共享此退场;早期模板走 `TemplateFrame`/`AdvancedFrame` + `EntranceExit` 不受影响。

### 2.6 P2 S3 —— 竖屏/方形适配(commit `b33fb92`,**需视觉验证**)

- 15 个 generated 模板把 `1920 * unit` / `1080 * unit` 绝对定位替换为 `width` / `height`(因为 `unit=min(w/1920,h/1080)` 在竖屏/方形下会让 `1080*unit` ≠ 画布高,内容缩到左上角)。
- 涉及文件:`confetti-celebrate、gauge-readout、glow-flyline、grain-dissolve、odometer-roll、photo-masonry、photo-row-strip、polaroid-photo、sepia-album、skeleton-reveal、split-flap、spotlight-photo、svg-trace、typewriter-retype、typewriter-terminal`。

### 2.7 P2 S2 —— 样式预设配色(commit `1cce711`,**需视觉验证**)

- `gauge-readout` / `confetti-celebrate` / `voice-waveform` 三个深底数据卡改用 `useResolvedMotionTheme`:卡片底 `rgba(...)` → `theme.surface`、白字 `#F7F9FB` → `theme.ink`。
- **诚实说明**:其余 generated 模板的写死色是核心视觉(骨架灰/终端灰/纸张米白/仪表红),有意保留;`stylePreset` 的 `ink` 在三种预设下差异极小(`#F7F9FB` vs `#FFFFFF`),真正有差异的是 `surface`(背景深浅)与 `radius`(圆角),故只对「深底数据卡」做了 theme 化。

---

## 3. 自动检查(先跑,应全绿)

```bash
cd /Users/monarch/Documents/动效工厂/motion-factory
export PATH="/Users/monarch/.local/bin:/Users/monarch/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:$PATH"

pnpm check        # = eslint + tsc --noEmit + vitest run(全量)
```

预期:**eslint 0 错误(1 个既有无关 warning:`src/renderer/src/TemplateLibrary.tsx:9` 的 `@remotion/non-pure-animation`)**、**tsc 0 错误**、**vitest 38 文件 / 129 项全通过**。

若 `pnpm check` 失败,先看是本次改动引入还是环境问题;本次改动不应引入任何失败。

---

## 4. 视觉回归验证(重点 —— Codex 看图)

视觉回归依赖 `vendor/chrome-headless-shell` 与 `dist/remotion`(当前均已就绪)。渲染产物是 PNG 静帧,Codex 用多模态直接看。

### 4.1 工具与输出位置

```bash
pnpm visual:build-tool    # 编译 render-template-stills.ts → output/tools/render-template-stills.mjs
pnpm visual:stills        # 每模板默认第 60 帧 → output/template-previews/<template-id>/060.png
pnpm visual:keyframes     # 每模板 0/9/18/74/132/149 帧 → output/template-previews/<template-id>/{000,009,018,074,132,149}.png
pnpm visual:aspects       # 每模板三画幅 → output/template-aspects/<template-id>/{16x9,9x16,1x1}.png
pnpm visual:composer      # Composer 组件静帧 → output/composer-previews/<画幅>-<帧>.png
```

> 默认 150 帧、`edgeFrames=18`,故**退场段是第 132–149 帧**。`--keyframes` 的 132/149 帧正好落在退场段。
> 给脚本传参数需加 `--` 分隔(否则被 pnpm 拦截):`pnpm visual:stills -- --template=<id>`、`--frames=0,149`。

### 4.2 逐项视觉验证清单

**① S3 竖屏/方形(最高优先级)**
```bash
pnpm visual:build-tool && pnpm visual:aspects
```
看 `output/template-aspects/*/9x16.png` 与 `1x1.png`。**判定**:内容应**铺满画布 / 居中**,不得缩在左上角(修复前会缩成上部约 32% 高度的一条)。重点看 2.6 列的 15 个模板,尤其 `gauge-readout`、`odometer-roll`、`typewriter-terminal`、`svg-trace`、`confetti-celebrate`、`skeleton-reveal`。

**② S1 退场**
```bash
pnpm visual:build-tool && pnpm visual:keyframes
```
看 `output/template-previews/*/{132,149}.png`。**判定**:132 帧起内容应**整体淡出**,149 帧接近透明/明显变淡(对比 074 帧的完整画面)。

**③ P1a scanline-annotate**
```bash
pnpm visual:build-tool && pnpm visual:stills -- --template=scanline-annotate
```
看 `output/template-previews/scanline-annotate/060.png`。**判定**:取景框/网格目标**居中**(非左上角),背景**透明**(非深色底),无英文占位文字残留。

**④ P1b sepia-album**
```bash
pnpm visual:build-tool && pnpm visual:stills -- --template=sepia-album
```
看 `output/template-previews/sepia-album/060.png`。**判定**:背景**透明**(无米黄纸纹底),照片带 sepia 滤镜正常展示。

**⑤ P1c vintage-filter(Composer 组件)**
```bash
pnpm visual:composer
```
**判定**:老照片滤镜叠加层无异常、无混色穿透导致的意外效果(已移除 `mixBlendMode`)。

**⑥ S2 样式预设配色**
- `visual:*` 工具用 `defaultProps`(默认 `stylePreset: "editorial"`),无法直接看出 minimal/vibrant 差异。
- 验证方法:临时改 `src/templates/{gauge-readout,confetti-celebrate,voice-waveform}/manifest.ts` 的 `defaultProps.stylePreset` 为 `"minimal"` 再 `visual:stills`,对比卡片底色应更透(`theme.surface` 从 0.94 → 0.64)。验证后**改回 `"editorial"` 并丢弃临时改动**。
- 或仅确认这三模板在 editorial 下卡片底/白字渲染正常(theme 化未破坏默认外观)。

---

## 5. 真实渲染验证(可选,重,验证透明/编码)

```bash
pnpm test:exports        # 需先 pnpm remotion:bundle && electron-vite build;旧产物冲突先 rm -rf output
```

验证 ProRes 4444/4444XQ、PNG RGBA、H.264 整片 + 分段真实输出,自动断言 codec/pixel format/尺寸/帧率/帧数/Rec.709/无意外音轨。可额外确认透明通道未被 P1a/P1b 修复破坏(sepia-album 现在应是真透明)。

---

## 6. 环境与命令速查

```bash
export PATH="/Users/monarch/.local/bin:/Users/monarch/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:$PATH"

pnpm check             # 自动检查(每次改动后必跑)
pnpm visual:build-tool # 编译视觉工具
pnpm visual:stills|keyframes|aspects|composer  # 渲染静帧
pnpm test:exports      # 真实渲染冒烟(重)
```

---

## 7. 已知风险与未自动断言项(务必人工/多模态确认)

1. **所有视觉类改动(P1a/P1b/P1c、S1、S2、S3)此前未做真实渲染目视验证**——本轮修复的撰写环境无 Remotion 渲染二进制,只跑了 typecheck/lint/vitest。请以第 4 节的静帧为准逐项确认。
2. **S1 退场的副作用**:Composer 里把 generated 模板作为「模板场景」节点嵌入时,节点的 `exit` 动效与模板内部 `AlphaSurface` 退场会**叠加**(退场更快)。若视觉上退场过快,属已知取舍,需评估是否可接受。
3. **S2 价值有限**:`stylePreset` 的 ink/muted 差异极小,真正差异在 surface/radius;多数 generated 模板为透明背景、圆角写死,故 theme 化仅覆盖 3 个深底数据卡。这是有意取舍,不是遗漏。
4. **P0 白名单可能误拒历史项目素材**:若旧项目使用了非常规扩展名(如无扩展名字体、`.bin`),`assets:collect`/渲染会报「素材文件类型不受支持」,需用户重新链接为白名单内类型。

---

## 8. 交付底线

- 逐项跑完第 3、4 节,把**每张关键静帧的判定结论**记录下来(通过/异常 + 截图)。
- 发现问题时先定位是哪个 commit/文件引入,回读第 2 节对应项;修复后 `pnpm check` 全绿再复验视觉。
- 验收通过后,由用户决定是否 `git checkout main && git merge fix/p0-p1-audit`(本次改动尚未合并)。
