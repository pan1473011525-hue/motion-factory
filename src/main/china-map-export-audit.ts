import {
  getFrameRate,
  type MotionProject,
} from "../../packages/project-model/src";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  INSTALLED_CHINA_MAP_ARTWORK,
  fingerprintChinaMapReviewContent,
  type RenderableChinaMapArtwork,
} from "../../packages/china-map-data/src";
import {
  chinaProvinceMapSchema,
  getChinaProvinceMapFinalFilmReviewAudit,
  isChinaProvinceMapTemplateId,
} from "../templates/china-province-map/manifest";

export const buildChinaMapFinalFilmReviewAudit = (
  project: MotionProject,
  artwork: RenderableChinaMapArtwork | null = INSTALLED_CHINA_MAP_ARTWORK,
) => {
  const fps = getFrameRate(project.canvas.fps);
  if (project.editorMode === "template") {
    if (!isChinaProvinceMapTemplateId(project.template.id)) return null;
    const props = chinaProvinceMapSchema.parse(project.props);
    return getChinaProvinceMapFinalFilmReviewAudit(props, {
      width: project.canvas.width,
      height: project.canvas.height,
      durationInFrames: project.canvas.durationInFrames,
      fps,
      exportPresetId: project.exportPresetId,
    }, artwork);
  }

  const assets = project.composition.nodes.flatMap((node) => {
    if (node.hidden || node.componentId !== "template") return [];
    const templateId = String(node.props.templateId ?? "");
    if (!isChinaProvinceMapTemplateId(templateId)) return [];
    const props = chinaProvinceMapSchema.parse(node.props.templateProps);
    const audit = getChinaProvinceMapFinalFilmReviewAudit(props, {
      width: Math.max(1, Math.round(project.canvas.width * node.transform.width)),
      height: Math.max(1, Math.round(project.canvas.height * node.transform.height)),
      durationInFrames: node.timing.durationInFrames,
      fps,
      exportPresetId: project.exportPresetId,
    }, artwork);
    return [{
      nodeId: node.id,
      nodeName: node.name,
      templateId,
      transform: node.transform,
      timing: node.timing,
      map: audit,
    }];
  });
  if (assets.length === 0) return null;
  const first = assets[0]!.map;
  return {
    schemaVersion: 3,
    workflow: "final-film-legal-review-after-compositing",
    assetStatus: "production-asset",
    finalFilmLegalReviewRequired: true,
    visualWatermarkApplied: false,
    permittedUseTerritory: first.permittedUseTerritory,
    datasetId: first.datasetId,
    source: first.source,
    datasetSourceSha256: first.datasetSourceSha256,
    datasetArtworkSha256: first.datasetArtworkSha256,
    datasetPackageFingerprint: first.datasetPackageFingerprint,
    contentFingerprint: fingerprintChinaMapReviewContent({
      schema: "motioner-china-map-composer-review-v1",
      canvas: project.canvas,
      assets,
    }),
    view: {
      mode: "composer",
      label: `自由编排 · ${assets.length} 个地图图层`,
      activeRegionIds: [...new Set(assets.flatMap((asset) => asset.map.view.activeRegionIds))],
      modularCoordinateSystem: "composer-map-layers",
      businessGroupingIsAdministrativeDivision: false,
      businessGroupingNoticeRequired: assets.some((asset) => asset.map.view.businessGroupingNoticeRequired),
    },
    composer: {mapAssetCount: assets.length, assets},
    lockedElements: [...CHINA_MAP_LOCKED_ELEMENTS],
  } as const;
};
