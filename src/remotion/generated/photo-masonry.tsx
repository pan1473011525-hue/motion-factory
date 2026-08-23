// 瀑布流：computeMasonryLayout 布局 + 整墙缓滚 + 逐张浮起
// 布局使用按序号分配的比例模式（无真实尺寸时提供错落感），MediaSlot cover 裁切填充。
import type {PhotoMasonryProps} from "../../templates/photo-masonry/manifest";
import {AlphaSurface, SafeArea, ThemeProvider, useCanvasUnit, useMediaAssets} from "../primitives";
import {PhotoTile} from "../photo-tile";
import {computeMasonryLayout} from "react-photo-album";
import {Easing, interpolate, useCurrentFrame, useVideoConfig} from "remotion";
import {getMediaAssetId, type MediaPlacementInput} from "../../../packages/template-sdk/src";

const ANIM = 110; // 全部浮起完成帧（30fps 基准）
const PER_ITEM = 9;

// 按序号分配的比例模式（3:4 / 4:3 / 1:1 交替）
const ratioFor = (index: number): {width: number; height: number} => {
  const mode = index % 3;
  return mode === 0 ? {width: 3, height: 4} : mode === 1 ? {width: 4, height: 3} : {width: 1, height: 1};
};

export const PhotoMasonry: React.FC<PhotoMasonryProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const unit = useCanvasUnit();
  const runtimeAssets = useMediaAssets();
  const f = (n: number) => Math.max(1, Math.round((n * fps) / 30));

  const assets = [
    props.asset1, props.asset2, props.asset3, props.asset4,
    props.asset5, props.asset6, props.asset7, props.asset8,
    props.asset9, props.asset10, props.asset11, props.asset12,
  ].slice(0, props.itemCount);
  const gap = props.gap * unit;
  const radius = props.radius * unit;
  const containerWidth = width * 0.94;

  const runtimeById = new Map(runtimeAssets.map((asset) => [asset.id, asset]));
  const photos = assets.map((media, index) => {
    const assetId = getMediaAssetId(media);
    const metadata = runtimeById.get(assetId);
    const dimensions = metadata?.width && metadata?.height
      ? {width: metadata.width, height: metadata.height}
      : ratioFor(index);
    return {src: assetId || `__empty_${index}`, ...dimensions};
  });
  const model = computeMasonryLayout(photos, gap, 0, containerWidth, Math.min(props.columns, Math.max(1, assets.length)));
  if (!model) return null;

  // 计算每张图的 x/y
  const columnsCount = Number(model.variables?.columns) || Math.min(props.columns, Math.max(1, assets.length));
  const colWidth = containerWidth / columnsCount;
  const placed: Array<{media: MediaPlacementInput; x: number; y: number; w: number; h: number; index: number}> = [];
  const colY = new Array<number>(columnsCount).fill(0);
  model.tracks.forEach((column, colIndex) => {
    for (const item of column.photos) {
      const w = typeof item.width === "number" ? item.width : colWidth;
      const h = typeof item.height === "number" ? item.height : colWidth;
      placed.push({media: assets[item.index] ?? "", x: colIndex * colWidth, y: colY[colIndex], w, h, index: item.index});
      colY[colIndex] += h + gap;
    }
  });
  const wallHeight = Math.max(...colY);
  const safeHeight = height * 0.94;
  const titleBandHeight = props.title ? 66 * unit : 0;
  const visibleWallHeight = Math.max(1, safeHeight - titleBandHeight);
  const scrollDistance = Math.max(0, wallHeight - visibleWallHeight);
  const hasExtraVerticalSpace = height > 1080 * unit + 0.5;
  const wallOffsetY = hasExtraVerticalSpace ? Math.max(0, (safeHeight - titleBandHeight - wallHeight) / 2) : 0;

  // 整墙缓滚 + 逐张浮起
  const scroll = interpolate(frame, [0, f(ANIM + 40)], [0, scrollDistance], {extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic)});

  return (
    <AlphaSurface>
      <ThemeProvider preset={props.stylePreset} accent={props.accentColor}>
        <SafeArea inset={0.03}>
          <div style={{position: "absolute", inset: 0, display: "flex", flexDirection: "column"}}>
            {props.title && <div style={{fontSize: 44 * unit, fontWeight: 800, color: "#F7F9FB", marginBottom: 22 * unit, letterSpacing: 1}}>{props.title}</div>}
            <div style={{flex: 1, minHeight: 0, position: "relative", overflow: "hidden"}}>
              <div style={{position: "absolute", inset: 0, transform: `translateY(${wallOffsetY - scroll}px)`}}>
              {placed.map((item) => {
                const start = item.index * f(PER_ITEM);
                const progress = interpolate(frame, [start, start + f(26)], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic)});
                const appear = interpolate(frame, [start, start + f(12)], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
                return (
                  <div key={item.index} style={{
                    position: "absolute", left: item.x, top: item.y, width: item.w, height: item.h,
                    opacity: appear,
                    transform: `translateY(${(1 - progress) * 60 * unit}px)`,
                  }}>
                    <div style={{width: "100%", height: "100%", overflow: "hidden", borderRadius: radius, boxShadow: "0 6px 18px rgba(0,0,0,0.3)"}}>
                      <PhotoTile assetId={item.media} index={item.index} label={`图片 ${item.index + 1}`} />
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          </div>
        </SafeArea>
      </ThemeProvider>
    </AlphaSurface>
  );
};
