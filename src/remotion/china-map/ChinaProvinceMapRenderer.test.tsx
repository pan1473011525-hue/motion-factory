import {describe, expect, it, vi} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_MAP_COMPLIANCE_PROFILE,
  CHINA_PROVINCE_LEVEL_REGIONS,
  fingerprintChinaMapDevelopmentArtworkContent,
  fingerprintChinaMapArtworkContent,
  type ApprovedChinaMapArtwork,
  type DevelopmentChinaMapArtwork,
} from "../../../packages/china-map-data/src";
import {
  ChinaProvinceMapRenderer,
  getChinaMapLayoutScale,
  getChinaProvinceRegionFrameStyle,
} from "./ChinaProvinceMapRenderer";

vi.mock("remotion", async () => ({
  ...await vi.importActual<typeof import("remotion")>("remotion"),
  useCurrentFrame: () => 30,
  useVideoConfig: () => ({width: 1920, height: 1080, fps: 30, durationInFrames: 150}),
}));

const schematicArtwork = (): ApprovedChinaMapArtwork => {
  const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
    id: region.id,
    path: `M${index * 10} 0h8v8h-8z`,
    bounds: [index * 10, 0, index * 10 + 8, 8] as [number, number, number, number],
    approvedLabel: region.name,
    approvedLabelPath: `M${index * 10 + 2} 2h4v3h-4z`,
  }));
  const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({
    id,
    path: `M${index * 10} 20h8v8h-8z`,
  }));
  return {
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
        {documentType: "data-license", file: "evidence/license.pdf", sha256: "b".repeat(64), reference: "单元测试许可"},
        {documentType: "redistribution-authorization", file: "evidence/redistribution.pdf", sha256: "c".repeat(64), reference: "单元测试再分发"},
        {documentType: "source-map-review", file: "evidence/review.pdf", sha256: "d".repeat(64), reference: "单元测试底图审核"},
        {documentType: "internal-legal-approval", file: "evidence/internal-legal.pdf", sha256: "e".repeat(64), reference: "单元测试法务准入"},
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
      file: "unit-test/schematic.svg",
      sha256: "a".repeat(64),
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
};

const developmentSchematicArtwork = (): DevelopmentChinaMapArtwork => {
  const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => ({
    id: region.id,
    path: `M${index * 10} 0h8v8h-8z`,
    bounds: [index * 10, 0, index * 10 + 8, 8] as [number, number, number, number],
    approvedLabel: region.name,
    approvedLabelAnchor: [index * 10 + 4, 4] as [number, number],
  }));
  const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({
    id,
    path: `M${index * 10} 20h8v8h-8z`,
  }));
  return {
    developmentOnly: true,
    manifest: {
      schemaVersion: 1,
      datasetId: "official-development-schematic",
      title: "开发候选非地图几何",
      jurisdiction: "中华人民共和国",
      permittedUseTerritory: "中华人民共和国境内",
      source: {
        authorityName: "国家地理信息公共服务平台",
        productName: "行政区划服务 level=2",
        version: "unit-test",
        sourceUrl: "https://example.gov.cn/unit-test-development",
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
        viewBox: [0, 0, 340, 120],
      },
      internalUseNotice: "仅限中华人民共和国境内制作，最终成片由法务审核",
    },
    regions,
    lockedArtwork,
  };
};

describe("ChinaProvinceMapRenderer", () => {
  it("scales mandatory legal markings deterministically with output pixel area", () => {
    expect(getChinaMapLayoutScale(1920, 1080)).toBe(1);
    expect(getChinaMapLayoutScale(1080, 1920)).toBe(1);
    expect(getChinaMapLayoutScale(3840, 2160)).toBe(2);
    expect(getChinaMapLayoutScale(320, 180)).toBe(0.7);
    expect(getChinaMapLayoutScale(8192, 8192)).toBe(4);
  });

  it("computes deterministic and distinct fade, color-wipe, and pulse styles", () => {
    const shared = {
      fps: 30,
      start: 0,
      revealFrames: 18,
      defaultFill: "#1D2633",
      color: "#E2231A",
      accentColor: "#FFB020",
    };
    expect(getChinaProvinceRegionFrameStyle({...shared, frame: 0, animation: "fade"})).toEqual({
      fill: "#E2231A",
      fillOpacity: 0.18,
    });
    const wipe = getChinaProvinceRegionFrameStyle({...shared, frame: 0, animation: "color-wipe"});
    expect(wipe.fill).not.toBe(shared.color);
    expect(wipe.fillOpacity).toBe(1);
    expect(wipe.filter).toBeUndefined();
    const pulse = getChinaProvinceRegionFrameStyle({...shared, frame: 38, animation: "pulse"});
    expect(pulse.fill).toBe(shared.color);
    expect(pulse.fillOpacity).toBe(1);
    expect(pulse.filter).toContain(shared.accentColor);
  });

  it("keeps sovereignty artwork locked and exports without a visual watermark", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={schematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="existing"
        provinceModuleId="cn-beijing"
        provinceFraming="shared-full-map"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="fade"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup).not.toContain("地图送审样片");
    expect(markup).not.toContain("不得公开使用");
    expect(markup).toContain("底图审图号：测试审图号");
    expect(markup.match(/data-region-id=/gu)).toHaveLength(34);
    expect(markup.match(/data-locked-element=/gu)).toHaveLength(CHINA_MAP_LOCKED_ELEMENTS.length);
    expect(markup).toContain("cn-taiwan");
    expect(markup).toContain("south-china-sea-islands");
    expect(markup).toContain('data-approved-label="台湾省"');
  });

  it("renders official-source test data as a normal asset with fixed full-name labels", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={developmentSchematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="existing"
        provinceModuleId="cn-beijing"
        provinceFraming="shared-full-map"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="color-wipe"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup).not.toContain("开发候选底图");
    expect(markup).toContain("底图审图号：GS（2024）测试号");
    expect(markup).toContain('data-approved-label="香港特别行政区"');
    expect(markup).toContain("香港特别");
    expect(markup).toContain("行政区");
  });

  it("hides only administrative labels while retaining boundaries, source and approval number", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={developmentSchematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="existing"
        provinceModuleId="cn-beijing"
        provinceFraming="shared-full-map"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels={false}
        animation="color-wipe"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup).not.toContain("data-approved-label=");
    expect(markup).not.toContain("经审核的行政区注记");
    expect(markup.match(/data-region-id=/gu)).toHaveLength(34);
    expect(markup.match(/data-locked-element=/gu)).toHaveLength(CHINA_MAP_LOCKED_ELEMENTS.length);
    expect(markup).toContain("地图来源：国家地理信息公共服务平台");
    expect(markup).toContain("底图审图号：GS（2024）测试号");
  });

  it("renders one province as an aligned module while retaining every locked sovereignty element", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={developmentSchematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="province-module"
        provinceModuleId="cn-guangdong"
        provinceFraming="shared-full-map"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="fade"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup.match(/data-active-region="true"/gu)).toHaveLength(1);
    expect(markup).toContain('data-region-id="cn-guangdong" data-active-region="true"');
    expect(markup).toContain('data-approved-label="广东省"');
    expect(markup).not.toContain('data-approved-label="北京市"');
    expect(markup.match(/data-locked-element=/gu)).toHaveLength(CHINA_MAP_LOCKED_ELEMENTS.length);
    expect(markup).toContain("shared-official-full-map-viewbox");
    expect(markup).toContain("与全图共用坐标，可直接拼接");
  });

  it("auto-fits a focused province without rendering unrelated national paths", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={developmentSchematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="province-module"
        provinceModuleId="cn-guangdong"
        provinceFraming="focused-region"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="fade"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup.match(/data-region-id=/gu)).toHaveLength(1);
    expect(markup).toContain('data-locked-region="cn-guangdong"');
    expect(markup).not.toContain("data-locked-element=");
    expect(markup).toContain("official-province-local-fit");
    expect(markup).toContain("广东省独立地图 · 自动铺满重点展示");
  });

  it("marks regional views as presentation-only business groups", () => {
    const markup = renderToStaticMarkup(
      <ChinaProvinceMapRenderer
        artwork={developmentSchematicArtwork()}
        contentFingerprint={"a".repeat(64)}
        viewMode="region-northeast"
        provinceModuleId="cn-beijing"
        provinceFraming="shared-full-map"
        regions={[]}
        defaultFill="#1D2633"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="color-wipe"
        staggerFrames={2}
        revealFrames={12}
      />,
    );
    expect(markup.match(/data-active-region="true"/gu)).toHaveLength(3);
    expect(markup).toContain("东北区域 · 业务分组（非法定行政区划）");
    expect(markup.match(/data-locked-element=/gu)).toHaveLength(CHINA_MAP_LOCKED_ELEMENTS.length);
  });
});
