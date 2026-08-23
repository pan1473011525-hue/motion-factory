const {execFile} = require("node:child_process");
const {promisify} = require("node:util");
const {existsSync} = require("node:fs");
const {readFile} = require("node:fs/promises");
const {join} = require("node:path");
const {pathToFileURL} = require("node:url");

const run = promisify(execFile);
const archNames = ["ia32", "x64", "armv7l", "arm64", "universal"];

const getTarget = (platform, arch) => {
  if (platform === "darwin" && (arch === "arm64" || arch === "x64")) {
    return {
      compositorPackage: `compositor-darwin-${arch}`,
      executableNames: ["remotion", "ffmpeg", "ffprobe"],
      browserExecutable: "chrome-headless-shell",
    };
  }
  if (platform === "win32" && arch === "x64") {
    return {
      compositorPackage: "compositor-win32-x64-msvc",
      executableNames: ["remotion.exe", "ffmpeg.exe", "ffprobe.exe"],
      browserExecutable: "chrome-headless-shell.exe",
    };
  }
  return null;
};

module.exports = async (context) => {
  const platform = context.electronPlatformName;
  const arch = typeof context.arch === "number" ? archNames[context.arch] : String(context.arch);
  const target = getTarget(platform, arch);
  if (!target) throw new Error(`Motioner 不支持打包目标：${platform}-${arch}`);
  const internalChinaMapTest = process.env.MOTIONER_CHINA_MAP_INTERNAL_TEST_PACKAGE === "1";

  const appRoot = platform === "darwin"
    ? join(context.appOutDir, "Motioner.app")
    : context.appOutDir;
  const resources = platform === "darwin"
    ? join(appRoot, "Contents", "Resources")
    : join(appRoot, "resources");

  const [{stdout: branchOutput}, {stdout: commitOutput}, {stdout: statusOutput}] = await Promise.all([
    run("git", ["branch", "--show-current"]),
    run("git", ["rev-parse", "HEAD"]),
    run("git", ["status", "--porcelain=v1", "--untracked-files=all"]),
  ]);
  const branch = branchOutput.trim();
  const commit = commitOutput.trim();
  if (!internalChinaMapTest && (branch !== "main" || statusOutput.trim() !== "")) {
    throw new Error(`Motioner 正式打包源无效：要求 main 且工作区完全干净；当前分支 ${branch || "(detached HEAD)"}`);
  }
  if (internalChinaMapTest && (platform !== "darwin" || arch !== "arm64")) {
    throw new Error("中国地图内部测试安装包当前只支持 macOS arm64");
  }
  if (!internalChinaMapTest && Object.hasOwn(process.env, "MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD")) {
    throw new Error("Motioner 正式打包环境禁止设置 MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD");
  }
  if (internalChinaMapTest && process.env.MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD !== "1") {
    throw new Error("中国地图内部测试安装包缺少 MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD=1");
  }
  const developmentDatasetPath = join(process.cwd(), "packages", "china-map-data", "development", "dataset.json");
  const developmentDataset = JSON.parse(await readFile(developmentDatasetPath, "utf8"));
  if (internalChinaMapTest ? developmentDataset === null : developmentDataset !== null) {
    throw new Error(internalChinaMapTest
      ? "中国地图内部测试安装包必须包含官方来源测试数据"
      : "Motioner 正式安装包禁止携带中国地图开发候选数据");
  }

  const attestationPath = join(resources, "china-map-build-attestation.json");
  const attestation = JSON.parse(await readFile(attestationPath, "utf8"));
  const {assertChinaMapBuildAttestation} = await import(pathToFileURL(
    join(__dirname, "release-build-attestation.mjs"),
  ).href);
  assertChinaMapBuildAttestation(attestation, {
    version: context.packager.appInfo.version,
    platform,
    arch,
    commit,
    releaseChannel: internalChinaMapTest ? "internal-china-map-test" : "formal",
  });

  const {OFFLINE_RUNTIME_EXPECTATIONS, assertRuntimeDirectoryIntegrity} = await import(pathToFileURL(
    join(__dirname, "offline-runtime-integrity.mjs"),
  ).href);

  if (platform === "darwin") {
    const infoPlist = join(appRoot, "Contents", "Info.plist");
    await run("/usr/libexec/PlistBuddy", [
      "-c",
      "Set :NSAppTransportSecurity:NSAllowsArbitraryLoads false",
      infoPlist,
    ]);
  }

  const compositor = platform === "win32"
    ? join(resources, "remotion-binaries")
    : join(
      resources,
      "app.asar.unpacked",
      "node_modules",
      "@remotion",
      target.compositorPackage,
    );
  const unpackedNodeModules = join(resources, "app.asar.unpacked", "node_modules");
  const sharpPlatform = `${platform}-${arch}`;
  const criticalFiles = [
    ...target.executableNames.map((name) => join(compositor, name)),
    join(resources, "chrome-headless-shell", target.browserExecutable),
    join(resources, "remotion", "index.html"),
    attestationPath,
    join(unpackedNodeModules, "sharp", "package.json"),
    join(unpackedNodeModules, "@img", `sharp-${sharpPlatform}`, "package.json"),
    ...(platform === "darwin"
      ? [join(unpackedNodeModules, "@img", `sharp-libvips-${sharpPlatform}`, "package.json")]
      : []),
  ];
  const missing = criticalFiles.filter((path) => !existsSync(path));
  if (missing.length > 0) {
    throw new Error(
      `Motioner ${platform}-${arch} 离线运行时不完整：\n${missing.join("\n")}\n`
      + "请先运行对应平台的 prepare 脚本，并确认 build.asarUnpack 包含 Remotion 与 Sharp 原生运行时。",
    );
  }
  await assertRuntimeDirectoryIntegrity(
    join(resources, "chrome-headless-shell"),
    OFFLINE_RUNTIME_EXPECTATIONS[`${platform}-${arch}-chrome`],
    `Motioner ${platform}-${arch} Headless Chrome`,
  );
  await assertRuntimeDirectoryIntegrity(
    compositor,
    OFFLINE_RUNTIME_EXPECTATIONS[`${platform}-${arch}-remotion`],
    `Motioner ${platform}-${arch} Remotion compositor`,
  );
};
