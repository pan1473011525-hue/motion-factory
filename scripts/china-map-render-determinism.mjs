import {createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {cp, mkdtemp, readFile, readdir, rm, stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {pathToFileURL} from "node:url";

const ASPECTS = ["16x9", "9x16", "1x1"];
const ANIMATIONS = ["fade", "color-wipe", "pulse"];
const FRAMES = ["000", "045", "149"];

export const EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS = ASPECTS
  .flatMap((aspect) => ANIMATIONS.flatMap((animation) => FRAMES.map(
    (frame) => `${aspect}-${animation}-${frame}.png`,
  )))
  .sort((left, right) => left.localeCompare(right, "en"));

const hashFile = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");

export const fingerprintChinaMapStillDirectory = async (directory) => {
  const entries = await readdir(directory, {withFileTypes: true});
  const names = entries.map((entry) => entry.name).sort((left, right) => left.localeCompare(right, "en"));
  if (entries.some((entry) => !entry.isFile()) || JSON.stringify(names) !== JSON.stringify(EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS)) {
    throw new Error(`中国地图确定性静帧集合不完整或包含额外文件：${directory}`);
  }
  const files = await Promise.all(names.map(async (name) => {
    const path = join(directory, name);
    const info = await stat(path);
    return {name, bytes: info.size, sha256: await hashFile(path)};
  }));
  return {
    files,
    manifestSha256: createHash("sha256").update(JSON.stringify(files)).digest("hex"),
  };
};

export const assertChinaMapStillDirectoriesEqual = async (firstDirectory, secondDirectory) => {
  const [first, second] = await Promise.all([
    fingerprintChinaMapStillDirectory(firstDirectory),
    fingerprintChinaMapStillDirectory(secondDirectory),
  ]);
  if (JSON.stringify(first.files) !== JSON.stringify(second.files)) {
    const mismatches = first.files.flatMap((file, index) => (
      JSON.stringify(file) === JSON.stringify(second.files[index]) ? [] : [file.name]
    ));
    throw new Error(`中国地图重复渲染不确定：${mismatches.join("、")}`);
  }
  return {status: "byte-identical", files: first.files.length, manifestSha256: first.manifestSha256};
};

const run = (command, args, cwd) => new Promise((resolveRun, reject) => {
  const child = spawn(command, args, {cwd, stdio: "inherit"});
  child.once("error", reject);
  child.once("close", (code) => code === 0
    ? resolveRun()
    : reject(new Error(`${command} ${args.join(" ")} 退出代码：${code}`)));
});

const runCli = async () => {
  const projectRoot = resolve(import.meta.dirname, "..");
  const authorizedMode = process.argv.includes("--authorized");
  const outputDirectory = join(
    projectRoot,
    "output",
    authorizedMode ? "china-map-authorized-validation" : "china-map-development",
  );
  const temporary = await mkdtemp(join(tmpdir(), "motioner-china-map-determinism-"));
  const firstDirectory = join(temporary, "first");
  const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  try {
    const renderCommand = authorizedMode ? "visual:china-map-authorized" : "visual:china-map-development";
    await run(pnpm, [renderCommand], projectRoot);
    await cp(outputDirectory, firstDirectory, {recursive: true});
    await run(pnpm, [renderCommand], projectRoot);
    const result = await assertChinaMapStillDirectoriesEqual(firstDirectory, outputDirectory);
    process.stdout.write(`${JSON.stringify({mode: authorizedMode ? "authorized" : "development", ...result}, null, 2)}\n`);
  } finally {
    await rm(temporary, {recursive: true, force: true});
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await runCli();
}
