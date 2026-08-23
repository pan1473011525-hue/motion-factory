import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {lstat, mkdir, readFile, realpath, stat, writeFile} from "node:fs/promises";
import {dirname, isAbsolute, relative, resolve} from "node:path";
import {
  assertChinaMapDatasetAuthorizationCurrent,
  parseApprovedChinaMapArtwork,
  type ApprovedChinaMapArtwork,
} from "./index";

const DATASET_FILE = "dataset.json";
const MAX_DATASET_BYTES = 128 * 1024 * 1024;
const MAX_EVIDENCE_BYTES = 512 * 1024 * 1024;

const sha256File = async (path: string): Promise<string> => new Promise((resolveHash, reject) => {
  const hash = createHash("sha256");
  const stream = createReadStream(path);
  stream.on("data", (chunk) => hash.update(chunk));
  stream.on("error", reject);
  stream.on("end", () => resolveHash(hash.digest("hex")));
});

const resolvePackageFile = async (
  packageRoot: string,
  relativePath: string,
  maxBytes: number,
): Promise<string> => {
  const candidate = resolve(packageRoot, relativePath);
  const lexicalRelative = relative(packageRoot, candidate);
  if (!lexicalRelative || lexicalRelative.startsWith("..") || isAbsolute(lexicalRelative)) {
    throw new Error(`地图数据包文件越界：${relativePath}`);
  }
  if ((await lstat(candidate)).isSymbolicLink()) {
    throw new Error(`地图数据包不得使用符号链接：${relativePath}`);
  }
  const actual = await realpath(candidate);
  const actualRelative = relative(packageRoot, actual);
  if (actualRelative.startsWith("..") || isAbsolute(actualRelative)) {
    throw new Error(`地图数据包文件解析到包外：${relativePath}`);
  }
  const metadata = await stat(actual);
  if (!metadata.isFile()) throw new Error(`地图数据包条目不是普通文件：${relativePath}`);
  if (metadata.size > maxBytes) throw new Error(`地图数据包文件过大：${relativePath}`);
  return actual;
};

export type ValidatedChinaMapDatasetPackage = {
  artwork: ApprovedChinaMapArtwork;
  packageRoot: string;
  verifiedFiles: ReadonlyArray<{file: string; sha256: string}>;
};

/** Node-only gate used before an authorized dataset can be bundled into Motioner. */
export const validateChinaMapDatasetPackage = async (
  inputDirectory: string,
): Promise<ValidatedChinaMapDatasetPackage> => {
  const packageRoot = await realpath(inputDirectory);
  const datasetPath = await resolvePackageFile(packageRoot, DATASET_FILE, MAX_DATASET_BYTES);
  const artwork = parseApprovedChinaMapArtwork(JSON.parse(await readFile(datasetPath, "utf8")) as unknown);
  assertChinaMapDatasetAuthorizationCurrent(artwork.manifest, new Date());
  const declaredFiles = [
    {file: artwork.manifest.geometry.file, sha256: artwork.manifest.geometry.sha256, maxBytes: MAX_DATASET_BYTES},
    ...artwork.manifest.authorization.evidence.map((evidence) => ({
      file: evidence.file,
      sha256: evidence.sha256,
      maxBytes: MAX_EVIDENCE_BYTES,
    })),
  ];
  const fileDeclarations = new Map<string, {file: string; sha256: string; maxBytes: number}>();
  for (const declaration of declaredFiles) {
    const existing = fileDeclarations.get(declaration.file);
    if (existing && existing.sha256 !== declaration.sha256) {
      throw new Error(`地图数据包同一文件声明了不同哈希：${declaration.file}`);
    }
    fileDeclarations.set(declaration.file, declaration);
  }
  const verifiedFiles: Array<{file: string; sha256: string}> = [];
  for (const expected of fileDeclarations.values()) {
    const path = await resolvePackageFile(packageRoot, expected.file, expected.maxBytes);
    const actualSha256 = await sha256File(path);
    if (actualSha256 !== expected.sha256) {
      throw new Error(`地图数据包文件哈希不一致：${expected.file}`);
    }
    verifiedFiles.push({file: expected.file, sha256: actualSha256});
  }
  return {artwork, packageRoot, verifiedFiles};
};

export const installValidatedChinaMapDataset = async (
  validatedPackage: ValidatedChinaMapDatasetPackage,
  outputPath: string,
): Promise<void> => {
  await mkdir(dirname(outputPath), {recursive: true});
  await writeFile(outputPath, `${JSON.stringify(validatedPackage.artwork, null, 2)}\n`, {encoding: "utf8", flag: "w"});
};
