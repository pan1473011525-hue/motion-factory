const SHA256_PATTERN = /^[a-f0-9]{64}$/u;
const COMMIT_PATTERN = /^[a-f0-9]{40}$/u;
const COMPLIANCE_PROFILE_ID = "prc-public-map-2023-2-motioner-v1";

export const assertChinaMapBuildAttestation = (attestation, expected) => {
  const expectedChannel = expected.releaseChannel ?? "formal";
  if (
    attestation?.schemaVersion !== 1
    || attestation?.product !== "Motioner"
    || attestation?.version !== expected.version
    || attestation?.releaseChannel !== expectedChannel
    || !COMMIT_PATTERN.test(attestation?.git?.commit ?? "")
    || (expected.commit !== undefined && attestation?.git?.commit !== expected.commit)
    || attestation?.target?.platform !== expected.platform
    || attestation?.target?.arch !== expected.arch
    || attestation?.chinaMap?.complianceProfileId !== COMPLIANCE_PROFILE_ID
  ) {
    throw new Error("中国地图正式构建证明无效或与安装包目标不一致");
  }

  const map = attestation.chinaMap;
  if (expectedChannel === "internal-china-map-test") {
    if (
      expected.platform !== "darwin"
      || expected.arch !== "arm64"
      || map.mode !== "development-official-source"
      || map.developmentDataIncluded !== true
      || typeof attestation.git.branch !== "string"
      || attestation.git.branch.length === 0
      || typeof attestation.git.clean !== "boolean"
      || typeof map.datasetId !== "string"
      || map.datasetId.length < 3
      || !SHA256_PATTERN.test(map.datasetSourceSha256 ?? "")
      || !SHA256_PATTERN.test(map.datasetArtworkSha256 ?? "")
      || !SHA256_PATTERN.test(map.datasetPackageFingerprint ?? "")
      || map.controlledExternalPackageVerified !== false
      || map.verifiedExternalFiles !== 0
      || map.outputMode !== "production-asset-final-film-review-required"
    ) {
      throw new Error("中国地图 macOS 内部测试构建证明无效");
    }
    return attestation;
  }
  if (
    expectedChannel !== "formal"
    || attestation.git.branch !== "main"
    || attestation.git.clean !== true
    || map.developmentDataIncluded !== false
    || !["disabled", "authorized"].includes(map.mode)
  ) {
    throw new Error("中国地图正式构建证明无效或与安装包目标不一致");
  }
  if (map.mode === "disabled") {
    if (
      map.datasetId !== null
      || map.datasetSourceSha256 !== null
      || map.datasetArtworkSha256 !== null
      || map.datasetPackageFingerprint !== null
      || map.controlledExternalPackageVerified !== false
      || map.verifiedExternalFiles !== 0
      || map.outputMode !== "template-disabled"
    ) {
      throw new Error("中国地图禁用态构建证明包含矛盾的数据声明");
    }
  } else {
    if (
      typeof map.datasetId !== "string"
      || map.datasetId.length < 3
      || !SHA256_PATTERN.test(map.datasetSourceSha256 ?? "")
      || !SHA256_PATTERN.test(map.datasetArtworkSha256 ?? "")
      || !SHA256_PATTERN.test(map.datasetPackageFingerprint ?? "")
      || map.controlledExternalPackageVerified !== true
      || !Number.isInteger(map.verifiedExternalFiles)
      || map.verifiedExternalFiles < 5
      || map.outputMode !== "production-asset-final-film-review-required"
    ) {
      throw new Error("中国地图授权态构建证明缺少受控数据包复核结果");
    }
  }
  return attestation;
};
