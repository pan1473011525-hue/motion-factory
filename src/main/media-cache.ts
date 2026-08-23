import {spawn} from "node:child_process";
import {existsSync} from "node:fs";
import {mkdir} from "node:fs/promises";
import {basename, dirname, extname, join} from "node:path";
import type {ProjectAsset} from "../../packages/project-model/src";
import {fingerprintFile} from "./asset-fingerprint";
import {getRuntimeBinaryPath} from "./runtime-platform";

const run = async (executable: string, args: string[]): Promise<string> => new Promise((resolve, reject) => {
  const child = spawn(executable, args, {
    cwd: dirname(executable),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => { stdout += chunk; });
  child.stderr.on("data", (chunk: string) => { stderr += chunk; });
  child.once("error", reject);
  child.once("close", (code) => code === 0 ? resolve(stdout) : reject(new Error(stderr.trim() || `媒体缓存命令退出：${code}`)));
});

const imageExtensions = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".tif", ".tiff", ".heic", ".heif", ".avif"]);
const imageProxyExtensions = new Set([".tif", ".tiff", ".heic", ".heif", ".avif"]);

type ProbedStream = {width?: number; height?: number};

const isPositiveDimension = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const probeDimensions = async (ffprobe: string, path: string): Promise<ProbedStream> => {
  try {
    const raw = await run(ffprobe, [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=width,height",
      "-of", "json",
      path,
    ]);
    const parsed = JSON.parse(raw) as {streams?: ProbedStream[]};
    const dimensions = parsed.streams?.[0];
    if (!isPositiveDimension(dimensions?.width) || !isPositiveDimension(dimensions.height)) {
      throw new Error("缺少有效画面尺寸");
    }
    return dimensions;
  } catch {
    throw new Error(`无法读取素材尺寸：${basename(path)}`);
  }
};

const assertDecodable = async (ffmpeg: string, path: string): Promise<void> => {
  try {
    await run(ffmpeg, ["-v", "error", "-i", path, "-frames:v", "1", "-c:v", "rawvideo", "-f", "null", "-"]);
  } catch (error) {
    const detail = error instanceof Error ? error.message.split("\n").at(-1) : "无法读取首帧";
    throw new Error(`素材无法解码：${basename(path)}${detail ? `（${detail}）` : ""}`);
  }
};

export const prepareMediaCache = async (
  asset: ProjectAsset,
  cacheRoot: string,
  binariesDirectory: string | null,
): Promise<ProjectAsset> => {
  const fingerprint = await fingerprintFile(asset.path);
  const base = fingerprint.slice(0, 24);
  if (asset.kind === "font") return {...asset, fingerprint};
  if (asset.kind === "image" && extname(asset.path).toLowerCase() === ".svg") {
    return {...asset, fingerprint};
  }
  if (!binariesDirectory) {
    throw new Error(`媒体解码组件不可用，无法校验素材：${basename(asset.path)}`);
  }
  const ffmpeg = getRuntimeBinaryPath(binariesDirectory, "ffmpeg");
  const ffprobe = getRuntimeBinaryPath(binariesDirectory, "ffprobe");
  if (!ffmpeg || !ffprobe || !existsSync(ffmpeg) || !existsSync(ffprobe)) return {...asset, fingerprint};
  const thumbnails = join(cacheRoot, "thumbnails");
  const proxies = join(cacheRoot, "proxies");
  await Promise.all([mkdir(thumbnails, {recursive: true}), mkdir(proxies, {recursive: true})]);
  const thumbnailPath = join(thumbnails, `${base}.jpg`);

  if (asset.kind === "image") {
    if (!imageExtensions.has(extname(asset.path).toLowerCase())) return {...asset, fingerprint};
    await assertDecodable(ffmpeg, asset.path);
    const dimensions = await probeDimensions(ffprobe, asset.path);
    if (!existsSync(thumbnailPath)) {
      await run(ffmpeg, ["-v", "error", "-i", asset.path, "-frames:v", "1", "-vf", "scale=480:-2:force_original_aspect_ratio=decrease", "-q:v", "3", thumbnailPath]);
    }
    const needsProxy = imageProxyExtensions.has(extname(asset.path).toLowerCase());
    const proxyPath = needsProxy ? join(proxies, `${base}.png`) : undefined;
    if (proxyPath && !existsSync(proxyPath)) {
      await run(ffmpeg, ["-v", "error", "-i", asset.path, "-frames:v", "1", "-c:v", "png", proxyPath]);
    }
    return {
      ...asset,
      fingerprint,
      ...(existsSync(thumbnailPath) ? {thumbnailPath} : {}),
      ...(proxyPath && existsSync(proxyPath) ? {proxyPath} : {}),
      ...(isPositiveDimension(dimensions.width) ? {width: dimensions.width} : {}),
      ...(isPositiveDimension(dimensions.height) ? {height: dimensions.height} : {}),
    };
  }

  if (asset.kind !== "video") return {...asset, fingerprint};
  await assertDecodable(ffmpeg, asset.path);
  const dimensions = await probeDimensions(ffprobe, asset.path);
  const proxyPath = join(proxies, `${base}.mp4`);
  const rawDuration = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", asset.path]).catch(() => "");
  const durationSeconds = Number(rawDuration.trim());
  if (!existsSync(thumbnailPath)) {
    await run(ffmpeg, ["-v", "error", "-ss", "0", "-i", asset.path, "-frames:v", "1", "-vf", "scale=480:-2:force_original_aspect_ratio=decrease", "-q:v", "3", thumbnailPath]);
  }
  if (!existsSync(proxyPath)) {
    await run(ffmpeg, ["-v", "error", "-i", asset.path, "-map", "0:v:0", "-vf", "scale=trunc(min(1280\\,iw)/2)*2:-2:force_original_aspect_ratio=decrease", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", proxyPath]);
  }
  return {
    ...asset,
    fingerprint,
    ...(existsSync(thumbnailPath) ? {thumbnailPath} : {}),
    ...(existsSync(proxyPath) ? {proxyPath} : {}),
    ...(isPositiveDimension(dimensions.width) ? {width: dimensions.width} : {}),
    ...(isPositiveDimension(dimensions.height) ? {height: dimensions.height} : {}),
    ...(Number.isFinite(durationSeconds) && durationSeconds > 0 ? {durationSeconds} : {}),
  };
};
