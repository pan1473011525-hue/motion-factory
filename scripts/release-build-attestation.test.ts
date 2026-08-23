import {describe, expect, it} from "vitest";
import {assertChinaMapBuildAttestation} from "./release-build-attestation.mjs";

const sha = "b".repeat(64);
const disabledAttestation = () => ({
  schemaVersion: 1,
  product: "Motioner",
  version: "1.5.1",
  generatedAt: "2026-08-14T00:00:00.000Z",
  releaseChannel: "formal",
  git: {branch: "main", commit: "a".repeat(40), clean: true},
  target: {platform: "darwin", arch: "arm64"},
  chinaMap: {
    mode: "disabled",
    developmentDataIncluded: false,
    complianceProfileId: "prc-public-map-2023-2-motioner-v1",
    datasetId: null,
    datasetSourceSha256: null,
    datasetArtworkSha256: null,
    datasetPackageFingerprint: null,
    controlledExternalPackageVerified: false,
    verifiedExternalFiles: 0,
    outputMode: "template-disabled",
  },
});
const expected = {version: "1.5.1", platform: "darwin", arch: "arm64"};

describe("China map release build attestation", () => {
  it("accepts a consistent disabled-map package", () => {
    expect(assertChinaMapBuildAttestation(disabledAttestation(), expected)).toBeTruthy();
  });

  it("accepts a verified authorized package with final-film legal review output", () => {
    const attestation = disabledAttestation();
    Object.assign(attestation.chinaMap, {
      mode: "authorized",
      datasetId: "authorized-prc-map",
      datasetSourceSha256: sha,
      datasetArtworkSha256: sha,
      datasetPackageFingerprint: sha,
      controlledExternalPackageVerified: true,
      verifiedExternalFiles: 5,
      outputMode: "production-asset-final-film-review-required",
    });
    expect(assertChinaMapBuildAttestation(attestation, expected)).toBeTruthy();
  });

  it("rejects target mismatch and any development-data inclusion", () => {
    expect(() => assertChinaMapBuildAttestation(disabledAttestation(), {...expected, arch: "x64"})).toThrow(/目标不一致/u);
    expect(() => assertChinaMapBuildAttestation(disabledAttestation(), {...expected, commit: "c".repeat(40)})).toThrow(/目标不一致/u);
    const attestation = disabledAttestation();
    attestation.chinaMap.developmentDataIncluded = true;
    expect(() => assertChinaMapBuildAttestation(attestation, expected)).toThrow(/无效/u);
  });

  it("rejects contradictory disabled and authorized declarations", () => {
    const disabled = disabledAttestation();
    disabled.chinaMap.datasetId = "should-not-exist";
    expect(() => assertChinaMapBuildAttestation(disabled, expected)).toThrow(/禁用态/u);

    const authorized = disabledAttestation();
    Object.assign(authorized.chinaMap, {
      mode: "authorized",
      datasetId: "authorized-prc-map",
      datasetSourceSha256: sha,
      datasetArtworkSha256: sha,
      datasetPackageFingerprint: sha,
      controlledExternalPackageVerified: true,
      verifiedExternalFiles: 5,
      outputMode: "template-disabled",
    });
    expect(() => assertChinaMapBuildAttestation(authorized, expected)).toThrow(/受控数据包/u);
  });

  it("accepts a macOS-only official-source internal test package", () => {
    const attestation = disabledAttestation();
    attestation.releaseChannel = "internal-china-map-test";
    attestation.git.branch = "feat/china-map-animation";
    attestation.git.clean = false;
    Object.assign(attestation.chinaMap, {
      mode: "development-official-source",
      developmentDataIncluded: true,
      datasetId: "official-source-test",
      datasetSourceSha256: sha,
      datasetArtworkSha256: sha,
      datasetPackageFingerprint: sha,
      outputMode: "production-asset-final-film-review-required",
    });
    expect(assertChinaMapBuildAttestation(attestation, {...expected, releaseChannel: "internal-china-map-test"})).toBeTruthy();
    expect(() => assertChinaMapBuildAttestation(attestation, expected)).toThrow(/无效|目标不一致/u);
  });
});
