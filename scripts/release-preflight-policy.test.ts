import {describe, expect, it} from "vitest";
import {assertFormalReleaseSource, type ReleasePreflightInput} from "./release-preflight-policy";

const validInput = (overrides: Partial<ReleasePreflightInput> = {}): ReleasePreflightInput => ({
  platform: "darwin",
  arch: "arm64",
  branch: "main",
  commit: "a".repeat(40),
  gitStatus: "",
  developmentBuildFlagPresent: false,
  developmentDataset: null,
  authorizedDataset: null,
  authorizedPackageConfigured: false,
  ...overrides,
});

describe("formal release preflight policy", () => {
  it("accepts only the fixed macOS and Windows release targets", () => {
    expect(assertFormalReleaseSource(validInput())).toBe("disabled");
    expect(assertFormalReleaseSource(validInput({platform: "win32", arch: "x64"}))).toBe("disabled");
    expect(() => assertFormalReleaseSource(validInput({platform: "darwin", arch: "x64"}))).toThrow(/不支持目标/u);
  });

  it("rejects non-main, dirty, or detached release sources", () => {
    expect(() => assertFormalReleaseSource(validInput({branch: "feat/map"}))).toThrow(/main/u);
    expect(() => assertFormalReleaseSource(validInput({branch: ""}))).toThrow(/main/u);
    expect(() => assertFormalReleaseSource(validInput({gitStatus: "?? local-file"}))).toThrow(/完全干净/u);
  });

  it("rejects every development candidate release bypass", () => {
    expect(() => assertFormalReleaseSource(validInput({developmentBuildFlagPresent: true}))).toThrow(/DEVELOPMENT_BUILD/u);
    expect(() => assertFormalReleaseSource(validInput({developmentDataset: {developmentOnly: true}}))).toThrow(/开发候选/u);
  });

  it("requires the controlled original package when authorized data is installed", () => {
    expect(() => assertFormalReleaseSource(validInput({authorizedDataset: {manifest: {}}}))).toThrow(/AUTHORIZED_PACKAGE/u);
    expect(assertFormalReleaseSource(validInput({
      authorizedDataset: {manifest: {}},
      authorizedPackageConfigured: true,
    }))).toBe("authorized");
  });
});
