import {AbsoluteFill, Composition, registerRoot} from "remotion";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_MAP_COMPLIANCE_PROFILE,
  CHINA_PROVINCE_LEVEL_REGIONS,
  fingerprintChinaMapArtworkContent,
  type ApprovedChinaMapArtwork,
} from "../../packages/china-map-data/src";
import {ChinaProvinceMapRenderer} from "../../src/remotion/china-map/ChinaProvinceMapRenderer";

const regions = CHINA_PROVINCE_LEVEL_REGIONS.map((region, index) => {
  const column = index % 6;
  const row = Math.floor(index / 6);
  const x = 8 + column * 90;
  const y = 8 + row * 55;
  return {
    id: region.id,
    path: `M${x} ${y}h78v43h-78z`,
    approvedLabel: region.name,
    approvedLabelPath: `M${x + 28} ${y + 18}h22v7h-22z`,
  };
});
const lockedArtwork = CHINA_MAP_LOCKED_ELEMENTS.map((id, index) => ({
  id,
  path: index === 0 ? "M4 4h538v328h-538z" : `M${8 + index * 48} 342h36v20h-36z`,
}));

const schematicArtwork: ApprovedChinaMapArtwork = {
  manifest: {
    schemaVersion: 1,
    datasetId: "visual-test-schematic",
    title: "视觉测试矩形，不是地图",
    jurisdiction: "中华人民共和国",
    permittedUseTerritory: "中华人民共和国境内",
    compliance: {
      profileId: CHINA_MAP_COMPLIANCE_PROFILE.id,
      reviewedOn: "2026-08-13",
      reviewedBy: "Motioner 单元测试",
      basis: [...CHINA_MAP_COMPLIANCE_PROFILE.basis],
    },
    source: {
      authorityType: "natural-resources-authority",
      authorityName: "Motioner 单元测试",
      productName: "非地图矩形布局",
      version: "visual-test-v1",
      sourceUrl: "https://example.gov.cn/visual-test",
      publicationDate: "2026-01-01",
      accessedDate: "2026-08-13",
      mapApprovalNumber: "测试数据·无审图效力",
    },
    authorization: {
      status: "granted",
      rightsHolder: "Motioner 单元测试",
      reference: "仅测试代码布局",
      grantedDate: "2026-08-13",
      expiresOn: null,
      permitsApplicationEmbedding: true,
      permitsInstallerRedistribution: true,
      permitsAnimatedDerivatives: true,
      domesticUseOnly: true,
      evidence: [
        {documentType: "data-license", file: "evidence/unit-test-license.txt", sha256: "b".repeat(64), reference: "仅测试代码布局"},
        {documentType: "redistribution-authorization", file: "evidence/unit-test-redistribution.txt", sha256: "c".repeat(64), reference: "仅测试代码布局"},
        {documentType: "source-map-review", file: "evidence/unit-test-review.txt", sha256: "d".repeat(64), reference: "仅测试代码布局"},
        {documentType: "internal-legal-approval", file: "evidence/unit-test-legal.txt", sha256: "e".repeat(64), reference: "仅测试代码布局"},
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
      file: "source/unit-test.svg",
      sha256: "a".repeat(64),
      artworkSha256: fingerprintChinaMapArtworkContent(regions, lockedArtwork),
      viewBox: [0, 0, 550, 370],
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

const SchematicComposition: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: "#111823", padding: 20}}>
    <div style={{position: "absolute", inset: 20}}>
      <ChinaProvinceMapRenderer
        artwork={schematicArtwork}
        contentFingerprint={"f".repeat(64)}
        viewMode="existing"
        provinceModuleId="cn-beijing"
        provinceFraming="shared-full-map"
        regions={[
          {regionId: "cn-beijing", color: "#E2231A", order: 0, value: 100},
          {regionId: "cn-shanghai", color: "#FFB020", order: 1, value: 88},
          {regionId: "cn-guangdong", color: "#47A7FF", order: 2, value: 76},
        ]}
        defaultFill="#263244"
        boundaryColor="#F4F7FB"
        labelColor="#F4F7FB"
        accentColor="#E2231A"
        showLabels
        animation="color-wipe"
        staggerFrames={3}
        revealFrames={18}
      />
    </div>
  </AbsoluteFill>
);

const Root: React.FC = () => (
  <Composition id="ChinaMapSchematic" component={SchematicComposition} width={960} height={540} fps={30} durationInFrames={150} />
);

registerRoot(Root);
