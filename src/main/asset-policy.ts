import {extname, isAbsolute} from "node:path";

// 允许作为项目素材引用的文件扩展名(小写,含点)。
// 与 media:select / font:select 的对话框过滤器保持一致,并预留音频类型。
// 该白名单用于封堵「打开恶意 .mfxproj 后把任意本地文件(私钥、配置、数据库等)
// 复制出去或经本地素材服务器读取」的路径:素材必须是已知媒体/字体类型。
const ALLOWED_ASSET_EXTENSIONS = new Set<string>([
  // 图片
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".tif", ".tiff", ".svg", ".heic", ".heif", ".avif",
  // 视频
  ".mov", ".mp4", ".m4v", ".webm",
  // 字体
  ".ttf", ".otf", ".woff", ".woff2",
  // 音频(当前 UI 未暴露,预留)
  ".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg",
]);

export const hasSafeAssetExtension = (path: string): boolean =>
  ALLOWED_ASSET_EXTENSIONS.has(extname(path).toLowerCase());

// 校验项目素材路径:必须是绝对路径,且扩展名属于已知媒体/字体类型。
// 校验失败时抛出用户可读错误,由调用方(主进程)在读取/复制素材前执行。
export const assertSafeAssetPath = (path: string): void => {
  if (!isAbsolute(path)) {
    throw new Error(`素材路径必须是绝对路径：${path}`);
  }
  if (!hasSafeAssetExtension(path)) {
    throw new Error(`素材文件类型不受支持：${extname(path) || "(无扩展名)"}`);
  }
};
