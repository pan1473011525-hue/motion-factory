# 给 Codex 的接手指令(直接复制本文件内容粘贴给 Codex)

你是接手 Motioner 项目测试的 Codex。Motioner 是一款本地透明动效生成器(Electron + React + Remotion 4.0.507 + pnpm monorepo),项目位于 `/Users/monarch/Documents/动效工厂/motion-factory`。

上一阶段做了一轮代码审查,修复了 **P0(安全)/ P1(健壮性 + 画面正确性)/ P2(适配性)** 一批问题,全部在分支 **`fix/p0-p1-audit`**(**尚未合并 main**)。你的任务是**验证这些修复**,重点是用你的多模态能力直接看渲染出的 PNG 静帧,判断视觉类改动是否正确。

## 第一步:读文档(按顺序)

1. `docs/REVIEW_FIX_HANDOFF.md` —— **你的主任务书**。包含分支/4 个 commit/改动清单(改了什么、为什么、怎么验)/逐项验证清单/已知风险。
2. `README.md` —— 能力清单与命令。
3. `docs/ARCHITECTURE.md` —— 架构(理解渲染管线、模板协议、信任边界)。

## 第二步:执行(按 REVIEW_FIX_HANDOFF.md 第 3、4 节)

先设环境:

```bash
cd /Users/monarch/Documents/动效工厂/motion-factory
export PATH="/Users/monarch/.local/bin:/Users/monarch/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:$PATH"
```

1. **自动检查**:`pnpm check`(eslint + tsc + vitest)。预期 eslint 0 错误(1 个既有无关 warning)、tsc 0 错误、vitest 38 文件 / 129 项全通过。
2. **视觉回归**(重点,用多模态看图,产物是 PNG 静帧):
   - `pnpm visual:build-tool && pnpm visual:aspects` → 看 `output/template-aspects/*/9x16.png` 与 `1x1.png`,判断竖屏/方形下内容是否**铺满/居中**(不得缩在左上角)。
   - `pnpm visual:build-tool && pnpm visual:keyframes` → 看 `output/template-previews/*/132.png` 与 `149.png`,判断是否**退场淡出**。
   - `pnpm visual:build-tool && pnpm visual:stills -- --template=scanline-annotate` → 判断取景框**居中**、背景**透明**。
   - `pnpm visual:build-tool && pnpm visual:stills -- --template=sepia-album` → 判断背景**透明**(无纸纹底)。
   - `pnpm visual:composer` → 判断 vintage-filter 滤镜叠加无异常。

## 第三步:交付(验收结论)

给出一份验收报告,逐项标注 **✅ 通过 / ❌ 异常**,6 项视觉清单(竖屏、退场、scanline、sepia、vintage、配色)每项都要有明确判定,异常项附截图路径或文字描述。发现问题时**定位到具体 commit/文件**,先报告、不要直接改代码。

## 注意

- 这批视觉改动**此前未做过目视验证**,你的看图判定是最终验收依据,请逐项认真看图。
- 给视觉脚本传参要加 `--` 分隔(如 `pnpm visual:stills -- --template=xxx`),否则参数被 pnpm 拦截。
- 不要未经确认就合并分支或改代码;你的输出是验收报告,不是新改动。
