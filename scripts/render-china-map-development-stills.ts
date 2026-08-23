import {mkdir} from "node:fs/promises";
import {join, resolve} from "node:path";
import {renderStill, selectComposition} from "@remotion/renderer";
import {
  AUTHORIZED_CHINA_MAP_ARTWORK,
  CHINA_PROVINCE_LEVEL_REGIONS,
  DEVELOPMENT_CHINA_MAP_ARTWORK,
} from "../packages/china-map-data/src";
import {
  chinaProvinceMapManifest,
  chinaProvinceMapModuleManifests,
} from "../src/templates/china-province-map/manifest";
import {CHINA_MAP_VIEW_MODES} from "../src/remotion/china-map/view-modes";

const authorizedMode = process.argv.includes("--authorized");
const viewModesMode = process.argv.includes("--view-modes");
const selectedArtwork = authorizedMode ? AUTHORIZED_CHINA_MAP_ARTWORK : DEVELOPMENT_CHINA_MAP_ARTWORK;
if (!selectedArtwork) throw new Error(authorizedMode
  ? "尚未安装通过受控原始包预检的授权中国地图数据"
  : "尚未生成本地开发候选底图。先执行 pnpm china-map:prepare-development -- --for-internal-development");

const root = resolve(".");
const outputRoot = join(root, "output", viewModesMode
  ? "china-map-view-modes"
  : authorizedMode ? "china-map-authorized-validation" : "china-map-development");
const serveUrl = join(root, "dist", "remotion");
const browserExecutable = join(root, "vendor", "chrome-headless-shell", "chrome-headless-shell");
const aspects = [
  {id: "16x9", width: 960, height: 540},
  {id: "9x16", width: 540, height: 960},
  {id: "1x1", width: 720, height: 720},
] as const;
const animations = ["fade", "color-wipe", "pulse"] as const;
const frames = [0, 45, 149] as const;
const palette = ["#D92D20", "#E66A1F", "#DCA514", "#159D75", "#1677C8", "#6554C0", "#A63D96"];
const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
  regionId: region.id,
  color: palette[index % palette.length]!,
  order: index,
  value: index + 1,
}));

await mkdir(outputRoot, {recursive: true});
if (viewModesMode) {
  for (const [index, mode] of CHINA_MAP_VIEW_MODES.entries()) {
    const templateProps = {
      ...chinaProvinceMapManifest.defaultProps,
      title: mode.label,
      viewMode: mode.value,
      provinceModuleId: "cn-guangdong" as const,
      provinceFraming: "shared-full-map" as const,
      regions,
      animation: "color-wipe" as const,
      staggerFrames: 2,
      revealFrames: 18,
    };
    const inputProps = {
      mode: "template" as const,
      templateId: chinaProvinceMapManifest.id,
      templateProps,
      assets: [],
      motionSettings: {speed: 1, reducedMotion: false, edgeFrames: 18},
    };
    const selected = await selectComposition({
      serveUrl,
      id: "MotionerComposition",
      inputProps,
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      logLevel: "warn",
    });
    await renderStill({
      serveUrl,
      composition: {...selected, width: 960, height: 720, durationInFrames: 150, fps: 30},
      inputProps,
      frame: 149,
      imageFormat: "png",
      output: join(outputRoot, `${String(index + 1).padStart(2, "0")}-${mode.value}.png`),
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      overwrite: true,
      logLevel: "warn",
    });
  }
  for (const [index, manifest] of chinaProvinceMapModuleManifests.entries()) {
    const inputProps = {
      mode: "template" as const,
      templateId: manifest.id,
      templateProps: manifest.defaultProps,
      assets: [],
      motionSettings: {speed: 1, reducedMotion: false, edgeFrames: 18},
    };
    const selected = await selectComposition({
      serveUrl,
      id: "MotionerComposition",
      inputProps,
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      logLevel: "warn",
    });
    await renderStill({
      serveUrl,
      composition: {...selected, width: 720, height: 720, durationInFrames: 150, fps: 30},
      inputProps,
      frame: 149,
      imageFormat: "png",
      output: join(outputRoot, `province-${String(index + 1).padStart(2, "0")}-${manifest.defaultProps.provinceModuleId}.png`),
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      overwrite: true,
      logLevel: "warn",
    });
  }
  const innerMongoliaManifest = chinaProvinceMapModuleManifests.find((manifest) =>
    manifest.defaultProps.provinceModuleId === "cn-inner-mongolia");
  if (!innerMongoliaManifest) throw new Error("缺少内蒙古自治区独立地图模板");
  const labelVisibilityCases = [{
    id: "labels-national-visible",
    manifest: chinaProvinceMapManifest,
    width: 960,
    templateProps: {
      ...chinaProvinceMapManifest.defaultProps,
      title: "全国地图 · 显示行政区名称",
      viewMode: "top-down-full" as const,
      regions,
      showLabels: true,
    },
  }, {
    id: "labels-national-hidden",
    manifest: chinaProvinceMapManifest,
    width: 960,
    templateProps: {
      ...chinaProvinceMapManifest.defaultProps,
      title: "全国地图 · 隐藏行政区名称",
      viewMode: "top-down-full" as const,
      regions,
      showLabels: false,
    },
  }, {
    id: "labels-province-visible",
    manifest: innerMongoliaManifest,
    width: 720,
    templateProps: {
      ...innerMongoliaManifest.defaultProps,
      title: "内蒙古自治区 · 显示名称",
      showLabels: true,
    },
  }, {
    id: "labels-province-hidden",
    manifest: innerMongoliaManifest,
    width: 720,
    templateProps: {
      ...innerMongoliaManifest.defaultProps,
      title: "内蒙古自治区 · 隐藏名称",
      showLabels: false,
    },
  }];
  for (const visualCase of labelVisibilityCases) {
    const inputProps = {
      mode: "template" as const,
      templateId: visualCase.manifest.id,
      templateProps: visualCase.templateProps,
      assets: [],
      motionSettings: {speed: 1, reducedMotion: false, edgeFrames: 18},
    };
    const selected = await selectComposition({
      serveUrl,
      id: "MotionerComposition",
      inputProps,
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      logLevel: "warn",
    });
    await renderStill({
      serveUrl,
      composition: {...selected, width: visualCase.width, height: 720, durationInFrames: 150, fps: 30},
      inputProps,
      frame: 149,
      imageFormat: "png",
      output: join(outputRoot, `${visualCase.id}.png`),
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      overwrite: true,
      logLevel: "warn",
    });
  }
  process.stdout.write(`中国地图视图与模块视觉回归：${CHINA_MAP_VIEW_MODES.length} 种视图 + ${chinaProvinceMapModuleManifests.length} 张省级独立地图 + ${labelVisibilityCases.length} 张名称显隐对照。\n`);
  process.exit(0);
}
for (const animation of animations) {
  const templateProps = {
    ...chinaProvinceMapManifest.defaultProps,
    title: `中国省级行政区 · ${animation}`,
    regions,
    animation,
    staggerFrames: 2,
    revealFrames: 18,
  };
  const inputProps = {
    mode: "template" as const,
    templateId: chinaProvinceMapManifest.id,
    templateProps,
    assets: [],
    motionSettings: {speed: 1, reducedMotion: false, edgeFrames: 18},
  };
  const selected = await selectComposition({
    serveUrl,
    id: "MotionerComposition",
    inputProps,
    browserExecutable,
    chromiumOptions: {disableWebSecurity: true},
    logLevel: "warn",
  });
  for (const aspect of aspects) {
    const composition = {...selected, width: aspect.width, height: aspect.height, durationInFrames: 150, fps: 30};
    for (const frame of frames) {
      await renderStill({
        serveUrl,
        composition,
        inputProps,
        frame,
        imageFormat: "png",
        output: join(outputRoot, `${aspect.id}-${animation}-${String(frame).padStart(3, "0")}.png`),
        browserExecutable,
        chromiumOptions: {disableWebSecurity: true},
        overwrite: true,
        logLevel: "warn",
      });
    }
  }
}
process.stdout.write(`中国地图${authorizedMode ? "受控授权数据" : "开发候选"}视觉回归：${aspects.length} 个画幅 × ${animations.length} 种动画 × ${frames.length} 帧。\n`);
