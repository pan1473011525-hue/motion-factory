import {mkdtemp, mkdir, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach, describe, expect, it} from "vitest";
import {
  EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS,
  assertChinaMapStillDirectoriesEqual,
} from "./china-map-render-determinism.mjs";

const temporaryDirectories: string[] = [];
afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {recursive: true, force: true})));
});

const createStillSet = async (root: string): Promise<void> => {
  await mkdir(root);
  await Promise.all(EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS.map((name) => writeFile(join(root, name), `png:${name}`)));
};

describe("China map render determinism", () => {
  it("accepts exactly 27 byte-identical development stills", async () => {
    const temporary = await mkdtemp(join(tmpdir(), "motioner-map-determinism-test-"));
    temporaryDirectories.push(temporary);
    const first = join(temporary, "first");
    const second = join(temporary, "second");
    await Promise.all([createStillSet(first), createStillSet(second)]);

    await expect(assertChinaMapStillDirectoriesEqual(first, second)).resolves.toMatchObject({
      status: "byte-identical",
      files: 27,
    });
  });

  it("rejects any changed frame or incomplete set", async () => {
    const temporary = await mkdtemp(join(tmpdir(), "motioner-map-determinism-test-"));
    temporaryDirectories.push(temporary);
    const first = join(temporary, "first");
    const second = join(temporary, "second");
    await Promise.all([createStillSet(first), createStillSet(second)]);
    await writeFile(join(second, EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS[0]!), "mutated");
    await expect(assertChinaMapStillDirectoriesEqual(first, second)).rejects.toThrow(/重复渲染不确定/u);
    await rm(join(second, EXPECTED_CHINA_MAP_DEVELOPMENT_STILLS[1]!));
    await expect(assertChinaMapStillDirectoriesEqual(first, second)).rejects.toThrow(/集合不完整/u);
  });
});
