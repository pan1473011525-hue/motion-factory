import {createHash} from "node:crypto";
import {createReadStream} from "node:fs";
import {readdir, stat} from "node:fs/promises";
import {relative, resolve, sep} from "node:path";

export const OFFLINE_RUNTIME_EXPECTATIONS = {
  "darwin-arm64-chrome": {
    files: 17,
    bytes: 202108564,
    fingerprint: "c425d498e25a3d951b04f1a9e55960960cc6206dbd53af23d97cdebb97cabc19",
  },
  "darwin-arm64-remotion": {
    // electron-builder deliberately prunes README.md and index.d.ts from the
    // optional compositor package. Bind the actual packaged runtime tree.
    files: 13,
    bytes: 17700295,
    fingerprint: "8f9629a428245f0f40c1aff008f92fd7c483e854be9e8ab22dfebb6a2afef1da",
  },
  "win32-x64-chrome": {
    files: 291,
    bytes: 282143444,
    fingerprint: "98790f11875b8af1d8232602f9eae7d91f0a101f9f688b96c78618ca55155fb8",
  },
  "win32-x64-remotion": {
    files: 29,
    bytes: 49821927,
    fingerprint: "a4ad229638378733532660d5c7ccaf8fd8defd32ab7dd6705797c424c0d38ed6",
  },
};

const hashFile = (path) => new Promise((resolveHash, reject) => {
  const hash = createHash("sha256");
  const stream = createReadStream(path);
  stream.on("data", (chunk) => hash.update(chunk));
  stream.on("error", reject);
  stream.on("end", () => resolveHash(hash.digest("hex")));
});

const collectFiles = async (root, directory, output) => {
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const absolutePath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(root, absolutePath, output);
      continue;
    }
    if (!entry.isFile()) throw new Error(`离线运行时不得包含符号链接或特殊文件：${absolutePath}`);
    const info = await stat(absolutePath);
    output.push({
      path: relative(root, absolutePath).split(sep).join("/"),
      bytes: info.size,
      sha256: await hashFile(absolutePath),
    });
  }
};

export const fingerprintRuntimeDirectory = async (directory) => {
  const root = resolve(directory);
  const files = [];
  await collectFiles(root, root, files);
  files.sort((left, right) => left.path.localeCompare(right.path, "en"));
  return {
    files: files.length,
    bytes: files.reduce((total, file) => total + file.bytes, 0),
    fingerprint: createHash("sha256").update(JSON.stringify(files)).digest("hex"),
  };
};

export const assertRuntimeDirectoryIntegrity = async (directory, expected, label) => {
  const actual = await fingerprintRuntimeDirectory(directory);
  if (
    actual.files !== expected.files
    || actual.bytes !== expected.bytes
    || actual.fingerprint !== expected.fingerprint
  ) {
    throw new Error(`${label} 完整目录指纹不匹配：预期 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
  }
  return actual;
};
