import {mkdtemp, mkdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, describe, expect, it} from "vitest";
import {assertRuntimeDirectoryIntegrity, fingerprintRuntimeDirectory} from "./offline-runtime-integrity.mjs";

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {recursive: true, force: true})));
});

describe("offline runtime directory integrity", () => {
  it("binds paths, bytes and contents and rejects any mutation", async () => {
    const root = await mkdtemp(join(tmpdir(), "motioner-runtime-integrity-"));
    temporaryDirectories.push(root);
    await mkdir(join(root, "locales"));
    await writeFile(join(root, "runtime.exe"), "MZ-fixture");
    await writeFile(join(root, "locales", "zh-CN.pak"), "fixture-locale");

    const expected = await fingerprintRuntimeDirectory(root);
    await expect(assertRuntimeDirectoryIntegrity(root, expected, "测试运行时")).resolves.toEqual(expected);

    await writeFile(join(root, "locales", "zh-CN.pak"), "mutated-locale");
    await expect(assertRuntimeDirectoryIntegrity(root, expected, "测试运行时")).rejects.toThrow(/完整目录指纹不匹配/u);
  });
});
