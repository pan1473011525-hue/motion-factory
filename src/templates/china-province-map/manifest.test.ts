import {describe, expect, it} from "vitest";
import {migrateTemplateProps, validateTemplateExport} from "../../../packages/template-sdk/src";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_PROVINCE_LEVEL_REGIONS,
  INSTALLED_CHINA_MAP_ARTWORK,
  fingerprintChinaMapDevelopmentArtworkContent,
  fingerprintChinaMapReviewContent,
  getChinaMapArtworkSourceSha256,
  type DevelopmentChinaMapArtwork,
} from "../../../packages/china-map-data/src";
import {
  chinaProvinceMapManifest,
  chinaProvinceMapModuleManifests,
  getChinaProvinceMapContentFingerprint,
  getChinaProvinceMapFinalFilmReviewAudit,
  validateChinaProvinceMapExport,
} from "./manifest";

const context = {width: 1920, height: 1080, durationInFrames: 150, fps: 30, exportPresetId: "prores-4444"};

const makeDevelopmentArtwork = (): DevelopmentChinaMapArtwork => {
  const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
    id: region.id,
    path: `M${index} 0h1v1h-1z`,
    bounds: [index, 0, index + 1, 1] as [number, number, number, number],
    approvedLabel: region.name,
    approvedLabelAnchor: [index, 1] as [number, number],
  }));
  const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({id, path: `M${index} 2h1v1h-1z`}));
  return {
    developmentOnly: true,
    manifest: {
      schemaVersion: 1,
      datasetId: "official-source-unit-test",
      title: "官方来源单元测试底图",
      jurisdiction: "中华人民共和国",
      permittedUseTerritory: "中华人民共和国境内",
      source: {
        authorityName: "国家地理信息公共服务平台",
        productName: "行政区划服务 level=2",
        version: "unit-test",
        sourceUrl: "https://example.gov.cn/unit-test",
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
};

describe("china province map manifest", () => {
  it("provides only the fixed 34-region selector and hides review state from normal fields", () => {
    const dataField = chinaProvinceMapManifest.fields.find((field) => field.key === "regions");
    expect(dataField?.control).toBe("data-array");
    if (dataField?.control !== "data-array") throw new Error("missing region data field");
    const regionColumn = dataField.columns.find((column) => column.key === "regionId");
    expect(regionColumn?.kind).toBe("select");
    if (regionColumn?.kind !== "select") throw new Error("missing region selector");
    expect(regionColumn.options).toHaveLength(34);
    const added = dataField.createNewItem?.(chinaProvinceMapManifest.defaultProps.regions);
    expect(added).toMatchObject({regionId: "cn-tianjin", order: 3});
    expect(chinaProvinceMapManifest.fields.map((field) => String(field.key))).not.toContain("reviewState");
    const viewModeField = chinaProvinceMapManifest.fields.find((field) => field.key === "viewMode");
    expect(viewModeField?.control).toBe("select");
    if (viewModeField?.control !== "select") throw new Error("missing map view mode selector");
    expect(viewModeField.options).toHaveLength(9);
    const provinceModuleField = chinaProvinceMapManifest.fields.find((field) => field.key === "provinceModuleId");
    expect(provinceModuleField?.control).toBe("select");
    if (provinceModuleField?.control !== "select") throw new Error("missing province module selector");
    expect(provinceModuleField.options).toHaveLength(34);
    const framingField = chinaProvinceMapManifest.fields.find((field) => field.key === "provinceFraming");
    expect(framingField?.control).toBe("select");
    const labelsField = chinaProvinceMapManifest.fields.find((field) => field.key === "showLabels");
    expect(labelsField?.control).toBe("boolean");
    expect(chinaProvinceMapManifest.composerAllowed).toBe(true);
  });

  it("registers every province-level unit as a fixed focused map template", () => {
    expect(chinaProvinceMapModuleManifests).toHaveLength(CHINA_PROVINCE_LEVEL_REGIONS.length);
    expect(new Set(chinaProvinceMapModuleManifests.map((manifest) => manifest.id)).size).toBe(34);
    for (const [index, manifest] of chinaProvinceMapModuleManifests.entries()) {
      const region = CHINA_PROVINCE_LEVEL_REGIONS[index]!;
      expect(manifest.name).toBe(`${region.name}地图`);
      expect(manifest.composerAllowed).toBe(true);
      expect(manifest.defaultProps).toMatchObject({
        viewMode: "province-module",
        provinceModuleId: region.id,
        provinceFraming: "focused-region",
      });
      expect(manifest.fields.map((field) => field.key)).not.toContain("provinceModuleId");
      expect(manifest.fields.find((field) => field.key === "showLabels")?.control).toBe("boolean");
      expect(manifest.schema.safeParse({...manifest.defaultProps, provinceModuleId: "cn-beijing"}).success)
        .toBe(region.id === "cn-beijing");
    }
  });

  it("migrates legacy map projects to the compatible existing view", () => {
    const legacy = {...chinaProvinceMapManifest.defaultProps} as Record<string, unknown>;
    delete legacy.viewMode;
    delete legacy.provinceModuleId;
    delete legacy.provinceFraming;
    expect(migrateTemplateProps(chinaProvinceMapManifest, "0.1.0", legacy)).toMatchObject({
      viewMode: "existing",
      provinceModuleId: "cn-beijing",
      provinceFraming: "shared-full-map",
      showLabels: true,
    });
  });

  it("migrates 0.3 projects with labels visible and accepts explicit label hiding", () => {
    const legacy = {...chinaProvinceMapManifest.defaultProps} as Record<string, unknown>;
    delete legacy.showLabels;
    expect(migrateTemplateProps(chinaProvinceMapManifest, "0.3.0", legacy)).toMatchObject({showLabels: true});
    const innerMongolia = chinaProvinceMapModuleManifests.find((manifest) =>
      manifest.defaultProps.provinceModuleId === "cn-inner-mongolia")!;
    const provinceLegacy = {...innerMongolia.defaultProps} as Record<string, unknown>;
    delete provinceLegacy.showLabels;
    expect(migrateTemplateProps(innerMongolia, "0.3.0", provinceLegacy)).toMatchObject({showLabels: true});
    expect(innerMongolia.schema.safeParse({...innerMongolia.defaultProps, showLabels: false}).success).toBe(true);
  });

  it("records label visibility in the map fingerprint and final-film audit", () => {
    const artwork = makeDevelopmentArtwork();
    const visible = {
      ...chinaProvinceMapManifest.defaultProps,
      datasetId: artwork.manifest.datasetId,
      datasetSourceSha256: getChinaMapArtworkSourceSha256(artwork),
      datasetArtworkSha256: artwork.manifest.geometry.artworkSha256,
      datasetPackageFingerprint: fingerprintChinaMapReviewContent(artwork),
      showLabels: true,
    };
    const hidden = {...visible, showLabels: false};
    expect(getChinaProvinceMapContentFingerprint(hidden, context))
      .not.toBe(getChinaProvinceMapContentFingerprint(visible, context));
    expect(getChinaProvinceMapFinalFilmReviewAudit(hidden, context, artwork).view.labelsVisible).toBe(false);
  });

  it("exports a normal production asset and records exact content for final-film review", () => {
    const draft = chinaProvinceMapManifest.defaultProps;
    const defaultValidation = validateTemplateExport(chinaProvinceMapManifest, draft, context);
    if (INSTALLED_CHINA_MAP_ARTWORK) expect(defaultValidation).toBeNull();
    else expect(defaultValidation).toContain("未包含可追溯的中国地图数据");
    expect(validateTemplateExport(chinaProvinceMapManifest, draft, {...context, exportPresetId: "lottie-json"})).toContain("不支持当前导出格式");
    const artwork = makeDevelopmentArtwork();
    const props = {
      ...draft,
      datasetId: artwork.manifest.datasetId,
      datasetSourceSha256: getChinaMapArtworkSourceSha256(artwork),
      datasetArtworkSha256: artwork.manifest.geometry.artworkSha256,
      datasetPackageFingerprint: fingerprintChinaMapReviewContent(artwork),
    };
    expect(validateChinaProvinceMapExport(props, context, artwork)).toBeNull();
    const audit = getChinaProvinceMapFinalFilmReviewAudit(props, context, artwork);
    expect(audit).toMatchObject({
      workflow: "final-film-legal-review-after-compositing",
      assetStatus: "production-asset",
      finalFilmLegalReviewRequired: true,
      visualWatermarkApplied: false,
      permittedUseTerritory: "中华人民共和国境内",
      contentFingerprint: getChinaProvinceMapContentFingerprint(props, context),
      view: {
        mode: "existing",
        activeRegionIds: CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id),
        modularCoordinateSystem: "shared-official-full-map-viewbox",
        businessGroupingIsAdministrativeDivision: false,
      },
    });
    expect(audit.lockedElements).toEqual(CHINA_MAP_LOCKED_ELEMENTS);
  });
});
