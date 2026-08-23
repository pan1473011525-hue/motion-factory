import {describe, expect, it} from "vitest";
import {
  fingerprintChinaMapReviewContent,
  type RenderableChinaMapArtwork,
} from "../../packages/china-map-data/src";
import {createComposerNode} from "../composer/registry";
import {createDefaultProject} from "../shared/default-project";
import {
  chinaProvinceMapManifest,
  chinaProvinceMapModuleManifests,
} from "../templates/china-province-map/manifest";
import {buildChinaMapFinalFilmReviewAudit} from "./china-map-export-audit";

const auditArtwork = {
  manifest: {
    datasetId: "china-map-export-audit-fixture",
    permittedUseTerritory: "中华人民共和国境内",
    source: {
      authorityName: "单元测试自然资源主管部门",
      productName: "单元测试已审地图",
      version: "test-v1",
      sourceUrl: "https://example.gov.cn/china-map-audit-fixture",
      accessedDate: "2026-08-23",
      mapApprovalNumber: "测试审图号",
    },
    geometry: {
      sha256: "1".repeat(64),
      artworkSha256: "2".repeat(64),
    },
  },
  regions: [],
  lockedArtwork: [],
} as unknown as RenderableChinaMapArtwork;

const auditDatasetProps = {
  datasetId: auditArtwork.manifest.datasetId,
  datasetSourceSha256: "1".repeat(64),
  datasetArtworkSha256: auditArtwork.manifest.geometry.artworkSha256,
  datasetPackageFingerprint: fingerprintChinaMapReviewContent(auditArtwork),
};

describe("China map export audit", () => {
  it("records each visible immutable map snapshot in Composer", () => {
    const project = createDefaultProject(
      "3ce0f817-8aa1-4c1e-9016-e814d09b34df",
      "2026-08-14T08:00:00.000Z",
    );
    const guangdong = chinaProvinceMapModuleManifests.find((manifest) =>
      manifest.defaultProps.provinceModuleId === "cn-guangdong")!;
    const nationalNode = createComposerNode("template", "national-map", 150, 0);
    nationalNode.name = chinaProvinceMapManifest.name;
    nationalNode.props = {
      templateId: chinaProvinceMapManifest.id,
      templateProps: {...chinaProvinceMapManifest.defaultProps, ...auditDatasetProps, showLabels: false},
    };
    const provinceNode = createComposerNode("template", "guangdong-map", 120, 1);
    provinceNode.name = guangdong.name;
    provinceNode.props = {
      templateId: guangdong.id,
      templateProps: {...guangdong.defaultProps, ...auditDatasetProps},
    };
    provinceNode.transform = {
      ...provinceNode.transform,
      x: 0.55,
      y: 0.2,
      width: 0.4,
      height: 0.5,
      rotation: 8,
    };
    provinceNode.timing = {from: 15, durationInFrames: 120};
    project.editorMode = "composer";
    project.canvas.durationInFrames = 150;
    project.composition.nodes = [nationalNode, provinceNode];

    const audit = buildChinaMapFinalFilmReviewAudit(project, auditArtwork);
    expect(audit).toMatchObject({
      schemaVersion: 3,
      workflow: "final-film-legal-review-after-compositing",
      view: {mode: "composer", modularCoordinateSystem: "composer-map-layers"},
      composer: {mapAssetCount: 2},
    });
    if (!audit || !("composer" in audit)) throw new Error("missing Composer map audit");
    expect(audit.composer.assets.map((asset) => asset.templateId)).toEqual([
      chinaProvinceMapManifest.id,
      guangdong.id,
    ]);
    expect(audit.composer.assets[1]).toMatchObject({
      transform: {x: 0.55, y: 0.2, rotation: 8},
      timing: {from: 15, durationInFrames: 120},
      map: {
        view: {
          provinceModuleId: "cn-guangdong",
          provinceFraming: "focused-region",
          modularCoordinateSystem: "official-province-local-fit",
        },
      },
    });
    expect(audit.composer.assets[0]!.map.view.labelsVisible).toBe(false);
    expect(audit.composer.assets[1]!.map.view.labelsVisible).toBe(true);
  });
});
