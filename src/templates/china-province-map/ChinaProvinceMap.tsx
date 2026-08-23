import {useVideoConfig} from "remotion";
import {
  INSTALLED_CHINA_MAP_ARTWORK,
  fingerprintChinaMapReviewContent,
  getChinaMapArtworkSourceSha256,
} from "../../../packages/china-map-data/src";
import {
  ChinaProvinceMapRenderer,
  getChinaMapLayoutScale,
} from "../../remotion/china-map/ChinaProvinceMapRenderer";
import {
  getChinaProvinceMapContentFingerprint,
  type ChinaProvinceMapProps,
} from "./manifest";

export const ChinaProvinceMap: React.FC<ChinaProvinceMapProps> = (props) => {
  const videoConfig = useVideoConfig();
  const layoutScale = getChinaMapLayoutScale(videoConfig.width, videoConfig.height);
  const artwork = INSTALLED_CHINA_MAP_ARTWORK;
  if (!artwork) throw new Error("尚未安装通过合规门禁的中国地图数据包");
  if (
    props.datasetId !== artwork.manifest.datasetId
    || props.datasetSourceSha256 !== getChinaMapArtworkSourceSha256(artwork)
    || props.datasetArtworkSha256 !== artwork.manifest.geometry.artworkSha256
    || props.datasetPackageFingerprint !== fingerprintChinaMapReviewContent(artwork)
  ) {
    throw new Error("项目引用的中国地图数据包与安装包内授权底图不一致");
  }
  const context = {
    width: videoConfig.width,
    height: videoConfig.height,
    durationInFrames: videoConfig.durationInFrames,
    fps: videoConfig.fps,
  };
  const contentFingerprint = getChinaProvinceMapContentFingerprint(props, context);
  return (
    <div style={{position: "absolute", inset: 0, display: "grid", gridTemplateRows: props.title ? "auto minmax(0, 1fr)" : "minmax(0, 1fr)", gap: 10 * layoutScale, padding: 20 * layoutScale, fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif'}}>
      {props.title && <div style={{fontSize: 28 * layoutScale, lineHeight: 1.2, fontWeight: 750, color: props.labelColor}}>{props.title}</div>}
      <div style={{position: "relative", minWidth: 0, minHeight: 0}}>
        <ChinaProvinceMapRenderer
          artwork={artwork}
          contentFingerprint={contentFingerprint}
          viewMode={props.viewMode}
          provinceModuleId={props.provinceModuleId}
          provinceFraming={props.provinceFraming}
          regions={props.regions}
          defaultFill={props.defaultFill}
          boundaryColor={props.boundaryColor}
          labelColor={props.labelColor}
          accentColor={props.accentColor}
          showLabels={props.showLabels}
          animation={props.animation}
          staggerFrames={props.staggerFrames}
          revealFrames={props.revealFrames}
        />
      </div>
    </div>
  );
};
