import {describe, expect, it} from "vitest";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_MAP_COMPLIANCE_PROFILE,
  CHINA_PROVINCE_LEVEL_REGIONS,
  approvedChinaMapArtworkSchema,
  assertChinaMapComplianceProfileCurrent,
  assertChinaMapDatasetAuthorizationCurrent,
  chinaMapDatasetManifestSchema,
  chinaMapRegionName,
  developmentChinaMapArtworkSchema,
  fingerprintChinaMapDevelopmentArtworkContent,
  fingerprintChinaMapReviewContent,
  fingerprintChinaMapArtworkContent,
} from "./index";

const validManifest = (artworkSha256 = "b".repeat(64)) => ({
  schemaVersion: 1,
  datasetId: "official-china-province-map",
  title: "依法授权的中国省级行政区地图测试清单",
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
    authorityName: "测试用自然资源主管部门占位名称",
    productName: "测试用已审地图产品",
    version: "2026-test-v1",
    sourceUrl: "https://example.gov.cn/approved-map",
    publicationDate: "2026-01-01",
    accessedDate: "2026-08-13",
    mapApprovalNumber: "测试审图号",
  },
  authorization: {
    status: "granted",
    rightsHolder: "测试权利人",
    reference: "测试授权文件编号",
    grantedDate: "2026-08-13",
    expiresOn: null,
    permitsApplicationEmbedding: true,
    permitsInstallerRedistribution: true,
    permitsAnimatedDerivatives: true,
    domesticUseOnly: true,
    evidence: [
      {documentType: "data-license", file: "evidence/test-license.pdf", sha256: "c".repeat(64), reference: "测试数据许可"},
      {documentType: "redistribution-authorization", file: "evidence/test-authorization.pdf", sha256: "d".repeat(64), reference: "测试再分发授权"},
      {documentType: "source-map-review", file: "evidence/test-source-map-review.pdf", sha256: "e".repeat(64), reference: "测试底图审核"},
      {documentType: "internal-legal-approval", file: "evidence/test-internal-legal-approval.pdf", sha256: "f".repeat(64), reference: "测试法务准入"},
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
    file: "resources/china-map/approved-map.svg",
    sha256: "a".repeat(64),
    artworkSha256,
    viewBox: [0, 0, 1200, 900],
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
});

describe("China map data compliance gate", () => {
  it("accepts only a complete, domestically authorized manifest", () => {
    expect(chinaMapDatasetManifestSchema.parse(validManifest()).regionIds).toHaveLength(34);
    expect(chinaMapRegionName("cn-taiwan")).toBe("台湾省");
    expect(chinaMapRegionName("cn-hong-kong")).toBe("香港特别行政区");
    expect(chinaMapRegionName("cn-macao")).toBe("澳门特别行政区");
  });

  it("rejects a missing province-level administrative unit", () => {
    const manifest = validManifest();
    manifest.regionIds = manifest.regionIds.filter((id) => id !== "cn-taiwan");
    expect(chinaMapDatasetManifestSchema.safeParse(manifest).success).toBe(false);
  });

  it("rejects any missing immutable sovereignty element", () => {
    const manifest = validManifest();
    manifest.lockedElements = manifest.lockedElements.filter((id) => id !== "south-china-sea-islands");
    expect(chinaMapDatasetManifestSchema.safeParse(manifest).success).toBe(false);
  });

  it("rejects datasets without installer redistribution permission", () => {
    const manifest = validManifest();
    manifest.authorization.permitsInstallerRedistribution = false;
    expect(chinaMapDatasetManifestSchema.safeParse(manifest).success).toBe(false);
  });

  it("rejects malformed geometry hashes and non-domestic terms", () => {
    const manifest = validManifest();
    manifest.geometry.sha256 = "not-a-hash";
    manifest.authorization.domesticUseOnly = false;
    expect(chinaMapDatasetManifestSchema.safeParse(manifest).success).toBe(false);
  });

  it("accepts only artwork with all approved regions and locked elements", () => {
    const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
        id: region.id,
        path: `M${index} 0h1v1h-1z`,
        bounds: [index, 0, index + 1, 1] as [number, number, number, number],
        approvedLabel: region.name,
        approvedLabelPath: `M${index} 1h1v1h-1z`,
      }));
    const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({id, path: `M${index} 2h1v1h-1z`}));
    const artwork = {
      manifest: validManifest(fingerprintChinaMapArtworkContent(regions, lockedArtwork)),
      regions,
      lockedArtwork,
    };
    expect(approvedChinaMapArtworkSchema.safeParse(artwork).success).toBe(true);
    artwork.regions = artwork.regions.filter((region) => region.id !== "cn-taiwan");
    expect(approvedChinaMapArtworkSchema.safeParse(artwork).success).toBe(false);
  });

  it("rejects any runtime path mutation after the artwork hash is approved", () => {
    const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
      id: region.id,
      path: `M${index} 0h1v1h-1z`,
      bounds: [index, 0, index + 1, 1] as [number, number, number, number],
      approvedLabel: region.name,
      approvedLabelPath: `M${index} 1h1v1h-1z`,
    }));
    const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({id, path: `M${index} 2h1v1h-1z`}));
    const artwork = {
      manifest: validManifest(fingerprintChinaMapArtworkContent(regions, lockedArtwork)),
      regions,
      lockedArtwork,
    };
    artwork.lockedArtwork[0]!.path = "M0 0h999v999z";
    expect(approvedChinaMapArtworkSchema.safeParse(artwork).success).toBe(false);
  });

  it("accepts a complete local development candidate without pretending legal approval", () => {
    const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
      id: region.id,
      path: `M${index} 0h1v1h-1z`,
      bounds: [index, 0, index + 1, 1] as [number, number, number, number],
      approvedLabel: region.name,
      approvedLabelAnchor: [index * 10, 10] as [number, number],
    }));
    const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({id, path: `M${index} 2h1v1h-1z`}));
    const candidate = {
      developmentOnly: true,
      manifest: {
        schemaVersion: 1,
        datasetId: "official-api-development-candidate",
        title: "官方接口本地开发候选",
        jurisdiction: "中华人民共和国",
        permittedUseTerritory: "中华人民共和国境内",
        source: {
          authorityName: "国家地理信息公共服务平台",
          productName: "行政区划服务 level=2",
          version: "test-snapshot",
          sourceUrl: "https://example.gov.cn/official-api",
          accessedDate: "2026-08-14",
          mapApprovalNumber: "GS（2024）测试号",
        },
        dataSafety: {
          classification: "public-map-data",
          nominalPositionAccuracyMeters: null,
          accuracyStatus: "pending-internal-legal-verification",
          offlineRuntimeOnly: true,
        },
        geometry: {
          format: "official-api-derived-svg-development-v1",
          sourceResponseSha256: "a".repeat(64),
          artworkSha256: fingerprintChinaMapDevelopmentArtworkContent(regions, lockedArtwork),
          projection: {
            id: "albers-equal-area-china-v1",
            name: "阿尔伯斯等面积圆锥投影（中国参数）",
            centralMeridian: 105,
            latitudeOfOrigin: 0,
            standardParallels: [25, 47],
          },
          viewBox: [0, 0, 1200, 900],
        },
        internalUseNotice: "仅限中华人民共和国境内制作，最终成片由法务审核",
      },
      regions,
      lockedArtwork,
    };
    expect(developmentChinaMapArtworkSchema.safeParse(candidate).success).toBe(true);
    const invalidName = {
      ...candidate,
      regions: candidate.regions.map((region, index) => index === 0 ? {...region, approvedLabel: "错误名称"} : region),
    };
    expect(developmentChinaMapArtworkSchema.safeParse(invalidName).success).toBe(false);
  });

  it("requires license, redistribution, source review and public-safe accuracy declarations", () => {
    const missingSourceReview = validManifest();
    missingSourceReview.authorization.evidence = missingSourceReview.authorization.evidence.filter((evidence) => evidence.documentType !== "source-map-review");
    expect(chinaMapDatasetManifestSchema.safeParse(missingSourceReview).success).toBe(false);
    const overPrecise = validManifest();
    overPrecise.dataSafety.nominalPositionAccuracyMeters = 1;
    expect(chinaMapDatasetManifestSchema.safeParse(overPrecise).success).toBe(false);
    const excludedBoundary = validManifest();
    excludedBoundary.dataSafety.nominalPositionAccuracyMeters = 10;
    expect(chinaMapDatasetManifestSchema.safeParse(excludedBoundary).success).toBe(false);
  });

  it("fingerprints canonical review content independently from object key ordering", () => {
    const first = fingerprintChinaMapReviewContent({title: "中国地图", regions: [{id: "cn-beijing", value: 1}], style: {fill: "#fff", opacity: 1}});
    const reordered = fingerprintChinaMapReviewContent({style: {opacity: 1, fill: "#fff"}, regions: [{value: 1, id: "cn-beijing"}], title: "中国地图"});
    const changed = fingerprintChinaMapReviewContent({style: {opacity: 1, fill: "#fff"}, regions: [{value: 2, id: "cn-beijing"}], title: "中国地图"});
    expect(first).toMatch(/^[a-f0-9]{64}$/u);
    expect(reordered).toBe(first);
    expect(changed).not.toBe(first);
  });

  it("stops real-map builds after the legal profile review deadline", () => {
    expect(() => assertChinaMapComplianceProfileCurrent(new Date("2027-02-09T12:00:00+08:00"))).not.toThrow();
    expect(() => assertChinaMapComplianceProfileCurrent(new Date("2027-02-10T00:00:00+08:00"))).toThrow("超过复核期限");
  });

  it("rejects expired or chronologically inconsistent data authorization", () => {
    const expiring = chinaMapDatasetManifestSchema.parse({
      ...validManifest(),
      authorization: {...validManifest().authorization, expiresOn: "2026-08-31"},
    });
    expect(() => assertChinaMapDatasetAuthorizationCurrent(expiring, new Date("2026-08-31T23:59:59+08:00"))).not.toThrow();
    expect(() => assertChinaMapDatasetAuthorizationCurrent(expiring, new Date("2026-09-01T00:00:00+08:00"))).toThrow("授权已于 2026-08-31 到期");

    const invalidDates = validManifest();
    invalidDates.source.publicationDate = "2026-09-01";
    expect(chinaMapDatasetManifestSchema.safeParse(invalidDates).success).toBe(false);
  });
});
