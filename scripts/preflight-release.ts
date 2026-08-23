import {
  AUTHORIZED_CHINA_MAP_ARTWORK,
  CHINA_MAP_COMPLIANCE_PROFILE,
  DEVELOPMENT_CHINA_MAP_ARTWORK,
  assertChinaMapComplianceProfileCurrent,
  fingerprintChinaMapReviewContent,
  getChinaMapArtworkSourceSha256,
} from "../packages/china-map-data/src";
import {validateChinaMapDatasetPackage} from "../packages/china-map-data/src/node";
import {execFile} from "node:child_process";
import {readFile, mkdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {promisify} from "node:util";
import {assertFormalReleaseSource} from "./release-preflight-policy";

const run = promisify(execFile);
const readArgument = (name: string): string => {
  const prefix = `--${name}=`;
  const value = process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
  if (!value) throw new Error(`缺少正式发布参数 ${prefix}<value>`);
  return value;
};

const platform = readArgument("platform");
const arch = readArgument("arch");
const internalChinaMapTest = process.argv.includes("--internal-china-map-test");
if (platform !== "darwin" && platform !== "win32") throw new Error(`正式发布平台无效：${platform}`);
if (arch !== "arm64" && arch !== "x64") throw new Error(`正式发布架构无效：${arch}`);

const [{stdout: branchOutput}, {stdout: commitOutput}, {stdout: statusOutput}] = await Promise.all([
  run("git", ["branch", "--show-current"]),
  run("git", ["rev-parse", "HEAD"]),
  run("git", ["status", "--porcelain=v1", "--untracked-files=all"]),
]);
const branch = branchOutput.trim();
const commit = commitOutput.trim();
const sourcePackage = process.env.MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE;
const mapMode = internalChinaMapTest
  ? (() => {
      if (platform !== "darwin" || arch !== "arm64") {
        throw new Error("中国地图内部测试安装包当前只支持 macOS arm64");
      }
      if (
        process.env.MOTIONER_CHINA_MAP_INTERNAL_TEST_PACKAGE !== "1"
        || process.env.MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD !== "1"
      ) {
        throw new Error("中国地图内部测试安装包必须显式设置 INTERNAL_TEST_PACKAGE=1 和 DEVELOPMENT_BUILD=1");
      }
      if (!DEVELOPMENT_CHINA_MAP_ARTWORK || AUTHORIZED_CHINA_MAP_ARTWORK) {
        throw new Error("中国地图内部测试安装包必须且只能包含官方来源测试数据");
      }
      return "development-official-source" as const;
    })()
  : assertFormalReleaseSource({
      platform,
      arch,
      branch,
      commit,
      gitStatus: statusOutput,
      developmentBuildFlagPresent: Object.hasOwn(process.env, "MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD"),
      developmentDataset: DEVELOPMENT_CHINA_MAP_ARTWORK,
      authorizedDataset: AUTHORIZED_CHINA_MAP_ARTWORK,
      authorizedPackageConfigured: Boolean(sourcePackage),
    });

const packageManifest = JSON.parse(await readFile(join(process.cwd(), "package.json"), "utf8")) as {version?: unknown};
if (typeof packageManifest.version !== "string" || packageManifest.version.trim() === "") {
  throw new Error("package.json 版本号无效");
}

let verifiedExternalFiles = 0;
if (AUTHORIZED_CHINA_MAP_ARTWORK) {
  assertChinaMapComplianceProfileCurrent(new Date());
  const validated = await validateChinaMapDatasetPackage(sourcePackage as string);
  if (fingerprintChinaMapReviewContent(validated.artwork) !== fingerprintChinaMapReviewContent(AUTHORIZED_CHINA_MAP_ARTWORK)) {
    throw new Error("正式发布源中的中国地图与受控原始数据包不一致");
  }
  verifiedExternalFiles = validated.verifiedFiles.length;
}

const artwork = AUTHORIZED_CHINA_MAP_ARTWORK ?? DEVELOPMENT_CHINA_MAP_ARTWORK;
if (artwork) assertChinaMapComplianceProfileCurrent(new Date());
const attestation = {
  schemaVersion: 1,
  product: "Motioner",
  version: packageManifest.version,
  generatedAt: new Date().toISOString(),
  releaseChannel: internalChinaMapTest ? "internal-china-map-test" : "formal",
  git: {branch, commit, clean: statusOutput.trim() === ""},
  target: {platform, arch},
  chinaMap: {
    mode: mapMode,
    developmentDataIncluded: Boolean(DEVELOPMENT_CHINA_MAP_ARTWORK),
    complianceProfileId: CHINA_MAP_COMPLIANCE_PROFILE.id,
    datasetId: artwork?.manifest.datasetId ?? null,
    datasetSourceSha256: artwork ? getChinaMapArtworkSourceSha256(artwork) : null,
    datasetArtworkSha256: artwork?.manifest.geometry.artworkSha256 ?? null,
    datasetPackageFingerprint: artwork ? fingerprintChinaMapReviewContent(artwork) : null,
    controlledExternalPackageVerified: Boolean(AUTHORIZED_CHINA_MAP_ARTWORK),
    verifiedExternalFiles,
    outputMode: artwork ? "production-asset-final-film-review-required" : "template-disabled",
  },
} as const;

const outputDirectory = join(process.cwd(), "output", "release-preflight");
await mkdir(outputDirectory, {recursive: true});
const outputPath = join(outputDirectory, "china-map-build-attestation.json");
await writeFile(outputPath, `${JSON.stringify(attestation, null, 2)}\n`, "utf8");
process.stdout.write(`${JSON.stringify({status: internalChinaMapTest ? "internal-china-map-test-preflight-passed" : "formal-release-preflight-passed", outputPath, ...attestation}, null, 2)}\n`);
