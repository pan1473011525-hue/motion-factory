import {describe, expect, it} from "vitest";
import {assertSafeAssetPath, hasSafeAssetExtension} from "./asset-policy";

describe("asset path policy", () => {
  it("accepts known image, video and font extensions", () => {
    for (const path of [
      "/tmp/photo.PNG",
      "/tmp/photo.jpeg",
      "/tmp/media-sample.svg",
      "/tmp/raw-image.tiff",
      "/tmp/phone-photo.heic",
      "/tmp/phone-photo.heif",
      "/tmp/modern-image.avif",
      "/tmp/clip.mov",
      "/tmp/clip.mp4",
      "/tmp/font.ttf",
      "/tmp/font.woff2",
    ]) {
      expect(hasSafeAssetExtension(path)).toBe(true);
    }
  });

  it("rejects non-media extensions", () => {
    for (const path of [
      "/home/user/.ssh/id_rsa",
      "/etc/passwd",
      "/tmp/notes.txt",
      "/tmp/config.json",
      "/tmp/archive.zip",
      "/tmp/noextension",
    ]) {
      expect(hasSafeAssetExtension(path)).toBe(false);
    }
  });

  it("rejects relative paths", () => {
    expect(() => assertSafeAssetPath("photo.png")).toThrow(/绝对路径/u);
    expect(() => assertSafeAssetPath("../.ssh/id_rsa")).toThrow(/绝对路径/u);
  });

  it("throws a readable error for unsupported extensions", () => {
    expect(() => assertSafeAssetPath("/home/user/.ssh/id_rsa")).toThrow(/类型不受支持/u);
  });
});
