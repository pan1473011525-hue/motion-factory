import {spawn} from "node:child_process";
import {existsSync} from "node:fs";
import {mkdir, readFile, readdir} from "node:fs/promises";
import {join} from "node:path";

const root = join(import.meta.dirname, "..");
const executable = process.platform === "win32"
  ? join(root, "release", "win-unpacked", "Motioner.exe")
  : join(root, "release", `mac-${process.arch}`, "Motioner.app", "Contents", "MacOS", "Motioner");
if (!existsSync(executable)) {
  throw new Error(process.platform === "win32"
    ? "请先运行 pnpm package:win:dir 或 package:win"
    : "请先运行 pnpm package:mac 或 package:dmg");
}
const directory = join(root, "output", "package-e2e", new Date().toISOString().replaceAll(":", "-"));
await mkdir(directory, {recursive: true});
const chinaMapTest = process.env.MOTIONER_E2E_CHINA_MAP === "1";
const output = join(directory, chinaMapTest ? "packaged-china-map-png" : "packaged-review-segments");
const code = await new Promise((resolve, reject) => {
  const child = spawn(executable, [], {env: {...process.env, MOTIONER_E2E_OUTPUT: output}, stdio: "inherit"});
  child.once("error", reject);
  child.once("close", resolve);
});
if (code !== 0) throw new Error(`打包应用 E2E 退出代码：${code}`);
if (!existsSync(output) || !existsSync(join(output, "motioner-export-report.json"))) {
  throw new Error("打包应用没有生成导出内容或 motioner-export-report.json");
}
const e2e = JSON.parse(await readFile(`${output}.e2e.json`, "utf8"));
const validation = e2e.event?.validation;
if (chinaMapTest) {
  if (!validation?.ok || validation.codec !== "png" || validation.pixelFormat !== "rgba" || validation.frames !== 90) {
    throw new Error(`中国地图打包应用验证结果不正确：${JSON.stringify(validation)}`);
  }
  const report = JSON.parse(await readFile(join(output, "motioner-export-report.json"), "utf8"));
  const audit = report.chinaMapFinalFilmReview;
  if (
    audit?.workflow !== "final-film-legal-review-after-compositing"
    || audit?.assetStatus !== "production-asset"
    || audit?.finalFilmLegalReviewRequired !== true
    || audit?.visualWatermarkApplied !== false
    || audit?.permittedUseTerritory !== "中华人民共和国境内"
    || audit?.view?.mode !== "existing"
    || audit?.view?.labelsVisible !== false
    || audit?.view?.modularCoordinateSystem !== "shared-official-full-map-viewbox"
    || audit?.view?.businessGroupingIsAdministrativeDivision !== false
    || !Array.isArray(audit?.view?.activeRegionIds)
    || audit.view.activeRegionIds.length !== 34
    || !Array.isArray(audit?.lockedElements)
    || audit.lockedElements.length !== 9
  ) {
    throw new Error(`中国地图最终成片法务追溯信息不正确：${JSON.stringify(audit)}`);
  }
  const pngFrames = (await readdir(output)).filter((file) => /^motioner-\d+\.png$/u.test(file)).sort();
  if (pngFrames.length !== 90 || !pngFrames[0] || !pngFrames[45] || !pngFrames[89]) {
    throw new Error(`中国地图 PNG 帧集合不完整：${pngFrames.length}`);
  }
  process.stdout.write(`PASS 中国地图 macOS 打包应用正常出片 E2E：${validation.summary}\n${output}\n`);
  process.exit(0);
}
if (!validation?.ok || validation.codec !== "h264" || validation.colorSpace !== "bt709" || validation.colorPrimaries !== "bt709" || validation.colorTransfer !== "bt709") {
  throw new Error(`打包应用验证结果不正确：${JSON.stringify(validation)}`);
}
if (!existsSync(join(output, "sections.json"))) throw new Error("打包应用没有生成 sections.json");
const sections = JSON.parse(await readFile(join(output, "sections.json"), "utf8"));
if (sections.segmented !== true || sections.segments?.length !== 3) {
  throw new Error(`分段清单不正确：${JSON.stringify(sections)}`);
}
for (const section of sections.segments) {
  if (!section.fileName || !existsSync(join(output, section.fileName))) {
    throw new Error(`分段文件不存在：${section.fileName ?? "unknown"}`);
  }
  if (section.nb_frames !== section.frameCount || section.codec_name !== "h264" || section.avg_frame_rate !== "30/1") {
    throw new Error(`分段媒体元数据不正确：${JSON.stringify(section)}`);
  }
}
process.stdout.write(`PASS 打包应用分段 E2E：${validation.summary}\n${output}\n`);
