import {Easing, interpolate, interpolateColors, useCurrentFrame, useVideoConfig} from "remotion";
import {
  CHINA_PROVINCE_LEVEL_REGIONS,
  parseRenderableChinaMapArtwork,
  type ChinaProvinceLevelRegionId,
  type RenderableChinaMapArtwork,
} from "../../../packages/china-map-data/src";
import {
  getChinaMapActiveRegionIds,
  getChinaMapScopeDescription,
  type ChinaMapViewMode,
} from "./view-modes";

export type ChinaProvinceRegionDatum = {
  regionId: ChinaProvinceLevelRegionId;
  color: string;
  order: number;
  value?: number;
};

export type ChinaProvinceMapRendererProps = {
  artwork: RenderableChinaMapArtwork;
  contentFingerprint: string;
  viewMode: ChinaMapViewMode;
  provinceModuleId: ChinaProvinceLevelRegionId;
  provinceFraming: "shared-full-map" | "focused-region";
  regions: ReadonlyArray<ChinaProvinceRegionDatum>;
  defaultFill: string;
  boundaryColor: string;
  labelColor: string;
  accentColor: string;
  showLabels: boolean;
  animation: "fade" | "color-wipe" | "pulse";
  staggerFrames: number;
  revealFrames: number;
};

export type ChinaProvinceRegionFrameStyle = {
  fill: string;
  fillOpacity: number;
  filter?: string;
};

/** Keeps mandatory boundaries, warnings, sources and approval numbers legible across output sizes. */
export const getChinaMapLayoutScale = (width: number, height: number): number =>
  Math.min(4, Math.max(0.7, Math.sqrt(width * height / (1920 * 1080))));

export const getChinaProvinceRegionFrameStyle = ({
  frame,
  fps,
  start,
  revealFrames,
  animation,
  defaultFill,
  color,
  accentColor,
}: {
  frame: number;
  fps: number;
  start: number;
  revealFrames: number;
  animation: ChinaProvinceMapRendererProps["animation"];
  defaultFill: string;
  color: string;
  accentColor: string;
}): ChinaProvinceRegionFrameStyle => {
  const progress = interpolate(frame, [start, start + Math.max(1, revealFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const pulse = animation === "pulse" && progress >= 1
    ? (Math.sin((frame - start) / Math.max(1, fps) * Math.PI * 2) + 1) / 2
    : 0;
  return {
    fill: animation === "color-wipe"
      ? interpolateColors(progress, [0, 1], [defaultFill, color])
      : color,
    fillOpacity: animation === "fade" ? 0.18 + progress * 0.82 : 1,
    ...(pulse > 0 ? {filter: `drop-shadow(0 0 ${2 + pulse * 5}px ${accentColor})`} : {}),
  };
};

const colorForRegion = (
  id: ChinaProvinceLevelRegionId,
  regions: ReadonlyArray<ChinaProvinceRegionDatum>,
  fallback: string,
): ChinaProvinceRegionDatum => regions.find((region) => region.regionId === id) ?? {
  regionId: id,
  color: fallback,
  order: CHINA_PROVINCE_LEVEL_REGIONS.findIndex((region) => region.id === id),
};

const boundaryHaloColor = (color: string): string => {
  const normalized = color.slice(1, 7);
  const [red, green, blue] = [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16) / 255);
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  return luminance > 0.52 ? "#0A0D12" : "#FFFFFF";
};

const developmentLabelLines = (label: string): ReadonlyArray<string> => {
  if (label === "内蒙古自治区") return ["内蒙古", "自治区"];
  if (label === "广西壮族自治区") return ["广西壮族", "自治区"];
  if (label === "西藏自治区") return ["西藏", "自治区"];
  if (label === "宁夏回族自治区") return ["宁夏回族", "自治区"];
  if (label === "新疆维吾尔自治区") return ["新疆维吾尔", "自治区"];
  if (label === "香港特别行政区") return ["香港特别", "行政区"];
  if (label === "澳门特别行政区") return ["澳门特别", "行政区"];
  return [label];
};

export const ChinaProvinceMapRenderer: React.FC<ChinaProvinceMapRendererProps> = ({
  artwork: rawArtwork,
  contentFingerprint,
  viewMode,
  provinceModuleId,
  provinceFraming,
  regions,
  defaultFill,
  boundaryColor,
  labelColor,
  accentColor,
  showLabels,
  animation,
  staggerFrames,
  revealFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const layoutScale = getChinaMapLayoutScale(width, height);
  const artwork = parseRenderableChinaMapArtwork(rawArtwork);
  if (!/^[a-f0-9]{64}$/u.test(contentFingerprint)) throw new Error("中国地图内容指纹无效");
  const [viewBoxX, viewBoxY, viewBoxWidth, viewBoxHeight] = artwork.manifest.geometry.viewBox;
  const activeRegionIds = getChinaMapActiveRegionIds(viewMode, provinceModuleId);
  const activeRegionSet = new Set(activeRegionIds);
  const fullMapView = viewMode === "existing" || viewMode === "top-down-full";
  const focusedProvinceView = viewMode === "province-module" && provinceFraming === "focused-region";
  const focusedRegion = focusedProvinceView
    ? artwork.regions.find((region) => region.id === provinceModuleId)
    : undefined;
  if (focusedProvinceView && !focusedRegion) throw new Error(`省级地图缺少区域几何：${provinceModuleId}`);
  const focusedBounds = focusedRegion?.bounds;
  const focusedWidth = focusedBounds ? focusedBounds[2] - focusedBounds[0] : 0;
  const focusedHeight = focusedBounds ? focusedBounds[3] - focusedBounds[1] : 0;
  const focusedPadding = Math.max(focusedWidth, focusedHeight) * 0.12;
  const renderViewBox = focusedBounds
    ? [
      focusedBounds[0] - focusedPadding,
      focusedBounds[1] - focusedPadding,
      focusedWidth + focusedPadding * 2,
      focusedHeight + focusedPadding * 2,
    ] as const
    : [viewBoxX, viewBoxY, viewBoxWidth, viewBoxHeight] as const;
  const renderedRegions = focusedProvinceView && focusedRegion ? [focusedRegion] : artwork.regions;
  const scopeDescription = getChinaMapScopeDescription(viewMode, provinceModuleId, provinceFraming);

  return (
    <div
      data-map-view-mode={viewMode}
      data-modular-coordinate-system={focusedProvinceView ? "official-province-local-fit" : "shared-official-full-map-viewbox"}
      style={{position: "absolute", inset: 0, overflow: "hidden", display: "grid", gridTemplateRows: "minmax(0, 1fr) auto", gap: 8 * layoutScale, fontFamily: '"PingFang SC", "Microsoft YaHei", sans-serif'}}
    >
      <div style={{position: "relative", minWidth: 0, minHeight: 0}}>
        <svg
          viewBox={renderViewBox.join(" ")}
          preserveAspectRatio="xMidYMid meet"
          style={{width: "100%", height: "100%", overflow: "visible"}}
          role="img"
          aria-label="中华人民共和国省级行政区地图"
        >
        <g aria-label="省级行政区填色">
          {renderedRegions.map((region) => {
            const active = activeRegionSet.has(region.id);
            const datum = colorForRegion(region.id, regions, defaultFill);
            const scopeOrder = fullMapView ? datum.order : activeRegionIds.indexOf(region.id);
            const start = Math.max(0, Math.round(Math.max(0, scopeOrder) * staggerFrames));
            const frameStyle = getChinaProvinceRegionFrameStyle({
              frame,
              fps,
              start,
              revealFrames,
              animation,
              defaultFill,
              color: datum.color,
              accentColor,
            });
            return (
              <path
                key={region.id}
                data-region-id={region.id}
                data-active-region={active ? "true" : "false"}
                d={region.path}
                fill={active ? frameStyle.fill : "transparent"}
                fillOpacity={active ? frameStyle.fillOpacity : 0}
                stroke={boundaryColor}
                strokeWidth={Math.max(0.6, viewBoxWidth / 1800) * layoutScale}
                vectorEffect="non-scaling-stroke"
                style={active && frameStyle.filter ? {filter: frameStyle.filter} : undefined}
              />
            );
          })}
        </g>

        <g aria-label="不可变主权与边界要素高对比衬线" fill="none" stroke={boundaryHaloColor(boundaryColor)} strokeWidth={Math.max(2.2, viewBoxWidth / 520) * layoutScale} pointerEvents="none">
          {focusedProvinceView && focusedRegion
            ? <path d={focusedRegion.path} vectorEffect="non-scaling-stroke" />
            : artwork.lockedArtwork.map((element) => <path key={element.id} d={element.path} vectorEffect="non-scaling-stroke" />)}
        </g>

        <g aria-label="不可变主权与边界要素" fill="none" stroke={boundaryColor} strokeWidth={Math.max(0.9, viewBoxWidth / 1200) * layoutScale} pointerEvents="none">
          {focusedProvinceView && focusedRegion
            ? <path data-locked-region={focusedRegion.id} d={focusedRegion.path} vectorEffect="non-scaling-stroke" />
            : artwork.lockedArtwork.map((element) => <path key={element.id} data-locked-element={element.id} d={element.path} vectorEffect="non-scaling-stroke" />)}
        </g>

        {showLabels && (
          <g aria-label="经审核的行政区注记" fill={labelColor} pointerEvents="none">
            {artwork.regions.filter((region) => activeRegionSet.has(region.id)).map((region) => {
              if ("approvedLabelPath" in region) {
                return (
                  <path
                    key={region.id}
                    d={region.approvedLabelPath}
                    data-approved-label={region.approvedLabel}
                    aria-label={region.approvedLabel}
                    fill={labelColor}
                    stroke={boundaryHaloColor(labelColor)}
                    strokeWidth={Math.max(1.6, viewBoxWidth / 900) * layoutScale}
                    vectorEffect="non-scaling-stroke"
                    style={{paintOrder: "stroke fill"}}
                  />
                );
              }
              const [anchorX, anchorY] = region.approvedLabelAnchor;
              const [offsetX, offsetY] = focusedProvinceView ? [0, 0] : region.approvedLabelOffset ?? [0, 0];
              const lines = developmentLabelLines(region.approvedLabel);
              const fontSize = focusedProvinceView
                ? renderViewBox[2] / (lines.length > 1 ? 22 : 18)
                : viewBoxWidth / (lines.length > 1 ? 118 : 105);
              return (
                <g key={region.id} data-approved-label={region.approvedLabel} aria-label={region.approvedLabel}>
                  {(offsetX !== 0 || offsetY !== 0) && (
                    <line
                      x1={anchorX}
                      y1={anchorY}
                      x2={anchorX + offsetX * 0.78}
                      y2={anchorY + offsetY * 0.78}
                      stroke={labelColor}
                      strokeWidth={(focusedProvinceView
                        ? renderViewBox[2] / 720
                        : Math.max(0.9, viewBoxWidth / 1500)) * layoutScale}
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  <text
                    x={anchorX + offsetX}
                    y={anchorY + offsetY - (lines.length - 1) * fontSize * 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={labelColor}
                    stroke={boundaryHaloColor(labelColor)}
                    strokeWidth={(focusedProvinceView
                      ? renderViewBox[2] / 420
                      : Math.max(1.4, viewBoxWidth / 1100)) * layoutScale}
                    fontSize={fontSize}
                    fontWeight={750}
                    style={{paintOrder: "stroke fill"}}
                  >
                    {lines.map((line, index) => (
                      <tspan key={line} x={anchorX + offsetX} dy={index === 0 ? 0 : fontSize * 1.05}>{line}</tspan>
                    ))}
                  </text>
                </g>
              );
            })}
          </g>
        )}
        </svg>
      </div>

      <div style={{display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 0.45fr)", gap: 10 * layoutScale, color: labelColor, fontSize: 13 * layoutScale, lineHeight: 1.35, pointerEvents: "none"}}>
        <span style={{minWidth: 0, overflowWrap: "anywhere", padding: `${4 * layoutScale}px ${7 * layoutScale}px`, borderRadius: 4 * layoutScale, background: "rgba(8,10,14,0.78)", textShadow: `0 0 ${2 * layoutScale}px ${boundaryHaloColor(labelColor)}`}}>地图来源：{artwork.manifest.source.authorityName} · {artwork.manifest.source.productName} · 显示：{scopeDescription}</span>
        <span style={{minWidth: 0, overflowWrap: "anywhere", padding: `${4 * layoutScale}px ${7 * layoutScale}px`, borderRadius: 4 * layoutScale, background: "rgba(8,10,14,0.78)", textAlign: "right", textShadow: `0 0 ${2 * layoutScale}px ${boundaryHaloColor(labelColor)}`}}>底图审图号：{artwork.manifest.source.mapApprovalNumber}</span>
      </div>

    </div>
  );
};
