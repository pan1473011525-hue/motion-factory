import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import sharp from "sharp";
import {afterEach, describe, expect, it} from "vitest";
import {premultiplyPngFile, premultiplyRgbaInPlace} from "./premultiply-alpha";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((path) => rm(path, {recursive: true, force: true})));
});

describe("premultiplied alpha", () => {
  it("multiplies RGB by alpha while preserving alpha", () => {
    const rgba = Uint8Array.from([
      250, 249, 253, 79,
      12, 18, 25, 255,
      90, 80, 70, 0,
    ]);
    premultiplyRgbaInPlace(rgba);
    expect(Array.from(rgba)).toEqual([
      77, 77, 78, 79,
      12, 18, 25, 255,
      0, 0, 0, 0,
    ]);
  });

  it("rewrites PNG channel values as premultiplied RGBA", async () => {
    const directory = await mkdtemp(join(tmpdir(), "motioner-premultiply-"));
    temporaryDirectories.push(directory);
    const path = join(directory, "frame.png");
    const input = Buffer.from([250, 249, 253, 79]);
    await sharp(input, {raw: {width: 1, height: 1, channels: 4}}).png().toFile(path);
    await premultiplyPngFile(path);
    const {data, info} = await sharp(await readFile(path)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
    expect(info).toMatchObject({width: 1, height: 1, channels: 4});
    expect(Array.from(data)).toEqual([77, 77, 78, 79]);
  });

  it("rejects malformed RGBA buffers", () => {
    expect(() => premultiplyRgbaInPlace(Uint8Array.from([1, 2, 3]))).toThrow("4 的倍数");
  });
});
