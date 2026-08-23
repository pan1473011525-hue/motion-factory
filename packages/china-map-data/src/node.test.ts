import {createHash} from "node:crypto";
import {mkdtemp, mkdir, rm, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {afterEach, describe, expect, it} from "vitest";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_MAP_COMPLIANCE_PROFILE,
  CHINA_PROVINCE_LEVEL_REGIONS,
  fingerprintChinaMapArtworkContent,
} from "./index";
import {validateChinaMapDatasetPackage} from "./node";

const temporaryDirectories: string[] = [];
const hash = (value: string): string => createHash("sha256").update(value).digest("hex");

const writeSchematicPackage = async (): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), "motioner-china-map-test-"));
  temporaryDirectories.push(root);
  await mkdir(join(root, "source"));
  await mkdir(join(root, "evidence"));
  const source = "<svg viewBox=\"0 0 340 120\"><!-- unit-test schematic, not a map --></svg>";
  const licenseEvidence = "unit-test data license placeholder";
  const redistributionEvidence = "unit-test redistribution authorization placeholder";
  const reviewEvidence = "unit-test map review placeholder";
  const legalEvidence = "unit-test internal legal approval placeholder";
  await writeFile(join(root, "source", "approved.svg"), source);
  await writeFile(join(root, "evidence", "license.txt"), licenseEvidence);
  await writeFile(join(root, "evidence", "redistribution.txt"), redistributionEvidence);
  await writeFile(join(root, "evidence", "map-review.txt"), reviewEvidence);
  await writeFile(join(root, "evidence", "internal-legal-approval.txt"), legalEvidence);
  const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
    id: region.id,
    path: `M${index * 10} 0h8v8h-8z`,
    bounds: [index * 10, 0, index * 10 + 8, 8] as [number, number, number, number],
    approvedLabel: region.name,
    approvedLabelPath: `M${index * 10 + 2} 2h4v3h-4z`,
  }));
  const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({id, path: `M${index * 10} 20h8v8h-8z`}));
  const dataset = {
    manifest: {
      schemaVersion: 1,
      datasetId: "unit-test-schematic",
      title: "单元测试非地图几何",
      jurisdiction: "中华人民共和国",
      permittedUseTerritory: "中华人民共和国境内",
      compliance: {
        profileId: CHINA_MAP_COMPLIANCE_PROFILE.id,
        reviewedOn: "2026-08-13",
        reviewedBy: "单元测试",
        basis: [...CHINA_MAP_COMPLIANCE_PROFILE.basis],
      },
      source: {
        authorityType: "natural-resources-authority",
        authorityName: "单元测试占位机构",
        productName: "非地图示意测试数据",
        version: "unit-test-v1",
        sourceUrl: "https://example.gov.cn/unit-test",
        publicationDate: "2026-01-01",
        accessedDate: "2026-08-13",
        mapApprovalNumber: "测试审图号",
      },
      authorization: {
        status: "granted",
        rightsHolder: "单元测试",
        reference: "单元测试",
        grantedDate: "2026-08-13",
        expiresOn: null,
        permitsApplicationEmbedding: true,
        permitsInstallerRedistribution: true,
        permitsAnimatedDerivatives: true,
        domesticUseOnly: true,
        evidence: [
          {documentType: "data-license", file: "evidence/license.txt", sha256: hash(licenseEvidence), reference: "单元测试许可"},
          {documentType: "redistribution-authorization", file: "evidence/redistribution.txt", sha256: hash(redistributionEvidence), reference: "单元测试再分发"},
          {documentType: "source-map-review", file: "evidence/map-review.txt", sha256: hash(reviewEvidence), reference: "单元测试底图审核"},
          {documentType: "internal-legal-approval", file: "evidence/internal-legal-approval.txt", sha256: hash(legalEvidence), reference: "单元测试法务准入"},
        ],
      },
      dataSafety: {
        classification: "public-map-data",
        nominalPositionAccuracyMeters: 11,
        containsRestrictedSurveyingData: false,
        containsStateSecrets: false,
        containsPersonalInformation: false,
        offlineRuntimeOnly: true,
      },
      geometry: {
        format: "approved-svg-v1",
        file: "source/approved.svg",
        sha256: hash(source),
        artworkSha256: fingerprintChinaMapArtworkContent(regions, lockedArtwork),
        viewBox: [0, 0, 340, 120],
        derivedFromApprovedArtwork: true,
        boundaryGeometryImmutable: true,
      },
      regionIds: CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id),
      lockedElements: [...CHINA_MAP_LOCKED_ELEMENTS],
      outputPolicy: {
        finalFilmLegalReviewRequired: true,
        productionAssetExportAllowed: true,
        visualWatermarkRequired: false,
        sourceApprovalNumberMustRemainVisible: true,
        contentFingerprintRequired: true,
      },
    },
    regions,
    lockedArtwork,
  };
  await writeFile(join(root, "dataset.json"), JSON.stringify(dataset));
  return root;
};

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, {recursive: true, force: true})));
});

describe("China map dataset package validator", () => {
  it("verifies source, evidence, artwork hash, completeness and package confinement", async () => {
    const root = await writeSchematicPackage();
    const result = await validateChinaMapDatasetPackage(root);
    expect(result.artwork.manifest.regionIds).toHaveLength(34);
    expect(result.verifiedFiles).toHaveLength(5);
  });

  it("rejects a modified source file", async () => {
    const root = await writeSchematicPackage();
    await writeFile(join(root, "source", "approved.svg"), "tampered");
    await expect(validateChinaMapDatasetPackage(root)).rejects.toThrow("哈希不一致");
  });
});
