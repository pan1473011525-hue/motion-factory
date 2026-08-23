import {
  INSTALLED_CHINA_MAP_ARTWORK,
  isDevelopmentChinaMapArtwork,
  type RenderableChinaMapArtwork,
} from "../../../packages/china-map-data/src";
import {
  getFrameRate,
  type MotionProject,
} from "../../../packages/project-model/src";
import {
  chinaProvinceMapSchema,
  getChinaProvinceMapContentFingerprint,
  isChinaProvinceMapTemplateId,
} from "../../templates/china-province-map/manifest";
import {
  getChinaMapActiveRegionIds,
  getChinaMapScopeDescription,
} from "../../remotion/china-map/view-modes";
import {InspectorGroup} from "./InspectorGroup";

const shortHash = (value: string): string => `${value.slice(0, 12)}…${value.slice(-8)}`;

export type ChinaMapComplianceSummary = {
  status: "production-asset";
  statusLabel: string;
  datasetId: string;
  datasetSourceSha256: string;
  datasetArtworkSha256: string;
  datasetPackageFingerprint: string;
  currentContentFingerprint: string;
  permittedUseTerritory: string;
  sourceDescription: string;
  baseMapApprovalNumber: string;
  viewDescription: string;
  activeRegionCount: number;
  publicDataSafetyDescription: string;
  developmentOnly: boolean;
};

export const getChinaMapComplianceSummary = (
  project: MotionProject,
  artwork: RenderableChinaMapArtwork | null = INSTALLED_CHINA_MAP_ARTWORK,
): ChinaMapComplianceSummary | null => {
  if (project.editorMode !== "template" || !isChinaProvinceMapTemplateId(project.template.id)) return null;
  const parsed = chinaProvinceMapSchema.safeParse(project.props);
  if (!parsed.success) return null;

  const props = parsed.data;
  const source = artwork?.manifest.source;
  const safety = artwork?.manifest.dataSafety;
  const developmentOnly = artwork ? isDevelopmentChinaMapArtwork(artwork) : false;
  return {
    status: "production-asset",
    statusLabel: developmentOnly
      ? "官方测试底图 · 可正常出片"
      : "受控底图 · 可正常出片",
    datasetId: props.datasetId,
    datasetSourceSha256: props.datasetSourceSha256,
    datasetArtworkSha256: props.datasetArtworkSha256,
    datasetPackageFingerprint: props.datasetPackageFingerprint,
    currentContentFingerprint: getChinaProvinceMapContentFingerprint(props, {
      width: project.canvas.width,
      height: project.canvas.height,
      durationInFrames: project.canvas.durationInFrames,
      fps: getFrameRate(project.canvas.fps),
    }),
    permittedUseTerritory: artwork?.manifest.permittedUseTerritory ?? "授权数据未安装",
    sourceDescription: source ? `${source.authorityName} · ${source.productName} · ${source.version}` : "授权数据未安装",
    baseMapApprovalNumber: source?.mapApprovalNumber ?? "授权数据未安装",
    viewDescription: getChinaMapScopeDescription(props.viewMode, props.provinceModuleId, props.provinceFraming),
    activeRegionCount: getChinaMapActiveRegionIds(props.viewMode, props.provinceModuleId).length,
    publicDataSafetyDescription: safety
      ? safety.nominalPositionAccuracyMeters === null
        ? "官方公开接口候选数据 · 平面精度待内部法务核验 · 离线运行"
        : `公开地图数据 · 平面精度不优于 ${safety.nominalPositionAccuracyMeters} 米 · 离线运行`
      : "授权数据未安装",
    developmentOnly,
  };
};

export const ChinaMapCompliancePanel: React.FC<{project: MotionProject}> = ({project}) => {
  const summary = getChinaMapComplianceSummary(project);
  if (!summary) return null;

  return (
    <InspectorGroup title="地图来源与成片审核" className="china-map-compliance-panel" defaultOpen>
      <div className="china-map-compliance">
        <strong className={`china-map-compliance-status status-${summary.status}`}>{summary.statusLabel}</strong>
        <p className="china-map-compliance-notice">
          Motioner 直接导出无水印地图动画素材。请先合成最终影片，再由法务审核完整成片；通过后直接发布，不需要返回 Motioner 二次制作。导出 sidecar 会保留本面板全部追溯信息。
        </p>
        <dl className="china-map-compliance-details">
          <div><dt>允许使用范围</dt><dd>{summary.permittedUseTerritory}</dd></div>
          <div><dt>权威数据来源</dt><dd>{summary.sourceDescription}</dd></div>
          <div><dt>底图审图号</dt><dd>{summary.baseMapApprovalNumber}</dd></div>
          <div><dt>当前视图</dt><dd>{summary.viewDescription} · {summary.activeRegionCount} 个省级单位</dd></div>
          <div><dt>数据集</dt><dd>{summary.datasetId}</dd></div>
          <div><dt>源文件哈希</dt><dd><code title={summary.datasetSourceSha256}>{shortHash(summary.datasetSourceSha256)}</code></dd></div>
          <div><dt>运行底图哈希</dt><dd><code title={summary.datasetArtworkSha256}>{shortHash(summary.datasetArtworkSha256)}</code></dd></div>
          <div><dt>地图数据指纹</dt><dd><code title={summary.datasetPackageFingerprint}>{shortHash(summary.datasetPackageFingerprint)}</code></dd></div>
          <div><dt>数据安全声明</dt><dd>{summary.publicDataSafetyDescription}</dd></div>
        </dl>
        <div className="china-map-compliance-fingerprint">
          <span>当前地图素材内容指纹</span>
          <code>{summary.currentContentFingerprint}</code>
        </div>
      </div>
    </InspectorGroup>
  );
};
