import {rename, unlink} from "node:fs/promises";
import sharp from "sharp";

export const premultiplyRgbaInPlace = (rgba: Uint8Array): void => {
  if (rgba.byteLength % 4 !== 0) {
    throw new Error("RGBA 像素缓冲区长度必须是 4 的倍数");
  }
  for (let offset = 0; offset < rgba.byteLength; offset += 4) {
    const alpha = rgba[offset + 3];
    if (alpha === 255) continue;
    if (alpha === 0) {
      rgba[offset] = 0;
      rgba[offset + 1] = 0;
      rgba[offset + 2] = 0;
      continue;
    }
    rgba[offset] = Math.round(rgba[offset] * alpha / 255);
    rgba[offset + 1] = Math.round(rgba[offset + 1] * alpha / 255);
    rgba[offset + 2] = Math.round(rgba[offset + 2] * alpha / 255);
  }
};

export const premultiplyPngFile = async (path: string): Promise<void> => {
  const {data, info} = await sharp(path, {limitInputPixels: false})
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject: true});
  if (info.channels !== 4) {
    throw new Error(`PNG 预乘需要 RGBA 输入，实际为 ${info.channels} 通道`);
  }
  premultiplyRgbaInPlace(data);
  const temporaryPath = `${path}.premultiplied-${process.pid}`;
  try {
    await sharp(data, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    })
      .png({compressionLevel: 6, adaptiveFiltering: true})
      .toFile(temporaryPath);
    await rename(temporaryPath, path);
  } finally {
    await unlink(temporaryPath).catch(() => undefined);
  }
};

export const premultiplyPngFiles = async (
  paths: ReadonlyArray<string>,
  options: {
    concurrency?: number;
    isCancelled?: () => boolean;
    onProgress?: (completed: number, total: number) => void;
  } = {},
): Promise<void> => {
  const total = paths.length;
  if (total === 0) return;
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 2, total));
  let nextIndex = 0;
  let completed = 0;
  const worker = async (): Promise<void> => {
    while (true) {
      if (options.isCancelled?.()) throw new Error("导出已取消");
      const index = nextIndex;
      nextIndex += 1;
      if (index >= total) return;
      await premultiplyPngFile(paths[index]);
      completed += 1;
      options.onProgress?.(completed, total);
    }
  };
  await Promise.all(Array.from({length: concurrency}, () => worker()));
};
