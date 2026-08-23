import {
  AUTHORIZED_CHINA_MAP_ARTWORK,
  DEVELOPMENT_CHINA_MAP_ARTWORK,
  assertChinaMapComplianceProfileCurrent,
  fingerprintChinaMapReviewContent,
} from "../packages/china-map-data/src";
import {validateChinaMapDatasetPackage} from "../packages/china-map-data/src/node";

const installed = AUTHORIZED_CHINA_MAP_ARTWORK;
const development = DEVELOPMENT_CHINA_MAP_ARTWORK;
const requireAuthorized = process.argv.includes("--require-authorized");
if (development) {
  if (process.env.MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD !== "1") {
    throw new Error("检测到本地中国地图开发候选数据；正式构建禁止携带。仅内部开发构建可显式设置 MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD=1");
  }
  process.stdout.write(`${JSON.stringify({
    status: "china-map-development-candidate",
    datasetId: development.manifest.datasetId,
    sourceResponseSha256: development.manifest.geometry.sourceResponseSha256,
    artworkSha256: development.manifest.geometry.artworkSha256,
    packageFingerprint: fingerprintChinaMapReviewContent(development),
    outputMode: "production-asset-final-film-review-required",
    visualWatermarkApplied: false,
    formalReleasePackagingAllowed: false,
    internalMacTestPackagingAllowed: true,
  }, null, 2)}\n`);
} else if (!installed) {
  if (requireAuthorized) throw new Error("授权中国地图视觉验收要求先安装通过门禁的真实受控数据包");
  process.stdout.write("中国地图预检：未安装授权数据，模板保持禁用。\n");
} else {
  assertChinaMapComplianceProfileCurrent(new Date());
  const sourcePackage = process.env.MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE;
  if (!sourcePackage) {
    throw new Error("已安装中国地图数据；正式构建前必须设置 MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE 并指向受控原始数据包");
  }
  const validated = await validateChinaMapDatasetPackage(sourcePackage);
  const installedFingerprint = fingerprintChinaMapReviewContent(installed);
  const sourceFingerprint = fingerprintChinaMapReviewContent(validated.artwork);
  if (installedFingerprint !== sourceFingerprint) {
    throw new Error("构建源中的中国地图与重新校验的受控原始数据包不一致");
  }
  process.stdout.write(`${JSON.stringify({
    status: "china-map-preflight-passed",
    datasetId: installed.manifest.datasetId,
    sourceSha256: installed.manifest.geometry.sha256,
    artworkSha256: installed.manifest.geometry.artworkSha256,
    packageFingerprint: installedFingerprint,
    outputMode: "production-asset-final-film-review-required",
    visualWatermarkApplied: false,
    verifiedExternalFiles: validated.verifiedFiles.length,
  }, null, 2)}\n`);
}
