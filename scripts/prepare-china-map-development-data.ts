import {createHash} from "node:crypto";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {unzipSync} from "node:zlib";
import {
  CHINA_MAP_LOCKED_ELEMENTS,
  CHINA_PROVINCE_LEVEL_REGIONS,
  developmentChinaMapArtworkSchema,
  fingerprintChinaMapDevelopmentArtworkContent,
  type ChinaProvinceLevelRegionId,
} from "../packages/china-map-data/src";

type Position = [number, number];
type MultiPolygonGeometry = {type: "MultiPolygon"; coordinates: Position[][][]};
type MultiLineStringGeometry = {type: "MultiLineString"; coordinates: Position[][]};
type Feature = {
  type: "Feature";
  properties: {name: string; gb: string; lng: number; lat: number};
  geometry: MultiPolygonGeometry | MultiLineStringGeometry;
};
type FeatureCollection = {type: "FeatureCollection"; features: Feature[]};

const SOURCE_URL = "https://cloudcenter.tianditu.gov.cn/api/portal/region/map?gb=156000000&level=2";
const OUTPUT_PATH = resolve("packages/china-map-data/development/dataset.json");
const VIEW_BOX = [0, 0, 1200, 900] as const;

const getArgument = (name: string): string | undefined => {
  const prefix = `--${name}=`;
  return process.argv.slice(2).find((argument) => argument.startsWith(prefix))?.slice(prefix.length);
};

if (!process.argv.includes("--for-internal-development")) {
  throw new Error("此命令只生成 macOS 内部测试使用的官方来源底图；请显式添加 --for-internal-development");
}

const chinaDate = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
};

const decodeOfficialResponse = (input: Uint8Array): Uint8Array => {
  const inflated = unzipSync(input);
  if (inflated.length % 4 !== 0) throw new Error("官方行政区划响应长度不符合公开前端解码协议");
  const output = new Uint8Array(inflated.length / 4);
  for (let source = 0, target = 0; source < inflated.length; source += 4, target += 1) {
    let packed = 0;
    for (let offset = 0; offset < 4; offset += 1) {
      packed += (inflated[source + offset]! & 255) << (8 * (3 - offset));
    }
    output[target] = packed >> 2;
  }
  return output;
};

const response = await fetch(getArgument("url") ?? SOURCE_URL, {
  headers: {Accept: "application/octet-stream", "User-Agent": "Motioner-China-Map-Internal-Development/1"},
});
if (!response.ok) throw new Error(`官方行政区划接口返回 HTTP ${response.status}`);
const decoded = decodeOfficialResponse(new Uint8Array(await response.arrayBuffer()));
const geoJson = JSON.parse(new TextDecoder().decode(decoded)) as FeatureCollection;
if (geoJson.type !== "FeatureCollection" || !Array.isArray(geoJson.features)) {
  throw new Error("官方行政区划响应不是 GeoJSON FeatureCollection");
}

const regionByName = new Map(CHINA_PROVINCE_LEVEL_REGIONS.map((region) => [region.name, region]));
const regionFeatures = geoJson.features.filter((feature) => feature.properties.name !== "境界线");
const boundaryFeatures = geoJson.features.filter((feature) => feature.properties.name === "境界线");
if (regionFeatures.length !== 34 || boundaryFeatures.length !== 8 || geoJson.features.length !== 42) {
  throw new Error(`官方 level=2 响应集合异常：省级 ${regionFeatures.length}、境界线 ${boundaryFeatures.length}、总计 ${geoJson.features.length}`);
}
for (const expected of CHINA_PROVINCE_LEVEL_REGIONS) {
  if (!regionFeatures.some((feature) => feature.properties.name === expected.name)) {
    throw new Error(`官方 level=2 响应缺少省级行政单位：${expected.name}`);
  }
}
if (regionFeatures.some((feature) => feature.geometry.type !== "MultiPolygon")) {
  throw new Error("官方省级行政区几何必须全部为 MultiPolygon");
}
if (boundaryFeatures.some((feature) => feature.geometry.type !== "MultiLineString")) {
  throw new Error("官方境界线几何必须全部为 MultiLineString");
}

const allPositions: Position[] = [];
const collectPositions = (value: unknown): void => {
  if (Array.isArray(value) && value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number") {
    allPositions.push([value[0], value[1]]);
    return;
  }
  if (Array.isArray(value)) value.forEach(collectPositions);
};
geoJson.features.forEach((feature) => collectPositions(feature.geometry.coordinates));
const toRadians = (degrees: number): number => degrees * Math.PI / 180;
const firstStandardParallel = toRadians(25);
const secondStandardParallel = toRadians(47);
const centralMeridian = toRadians(105);
const latitudeOfOrigin = toRadians(0);
const coneConstant = (Math.sin(firstStandardParallel) + Math.sin(secondStandardParallel)) / 2;
const projectionConstant = Math.cos(firstStandardParallel) ** 2
  + 2 * coneConstant * Math.sin(firstStandardParallel);
const radiusAtOrigin = Math.sqrt(
  projectionConstant - 2 * coneConstant * Math.sin(latitudeOfOrigin),
) / coneConstant;

/**
 * Deterministic spherical Albers equal-area projection using parameters commonly
 * used for a China-wide planar map. The official GeoJSON vertices remain
 * immutable; only their display-plane coordinates are derived here.
 */
const projectToAlbersPlane = ([longitude, latitude]: Position): Position => {
  const lambda = toRadians(longitude);
  const phi = toRadians(latitude);
  const theta = coneConstant * (lambda - centralMeridian);
  const radius = Math.sqrt(
    projectionConstant - 2 * coneConstant * Math.sin(phi),
  ) / coneConstant;
  return [
    radius * Math.sin(theta),
    radiusAtOrigin - radius * Math.cos(theta),
  ];
};

const planePositions = allPositions.map(projectToAlbersPlane);
const minimumPlaneX = Math.min(...planePositions.map(([x]) => x));
const maximumPlaneX = Math.max(...planePositions.map(([x]) => x));
const minimumPlaneY = Math.min(...planePositions.map(([, y]) => y));
const maximumPlaneY = Math.max(...planePositions.map(([, y]) => y));
const padding = 42;
const availableWidth = VIEW_BOX[2] - padding * 2;
const availableHeight = VIEW_BOX[3] - padding * 2;
const scale = Math.min(
  availableWidth / (maximumPlaneX - minimumPlaneX),
  availableHeight / (maximumPlaneY - minimumPlaneY),
);
const projectedWidth = (maximumPlaneX - minimumPlaneX) * scale;
const projectedHeight = (maximumPlaneY - minimumPlaneY) * scale;
const originX = (VIEW_BOX[2] - projectedWidth) / 2;
const originY = (VIEW_BOX[3] - projectedHeight) / 2;
const project = (position: Position): Position => {
  const [planeX, planeY] = projectToAlbersPlane(position);
  return [
    originX + (planeX - minimumPlaneX) * scale,
    originY + (maximumPlaneY - planeY) * scale,
  ];
};
const format = (value: number): string => value.toFixed(2).replace(/\.00$/u, "");
const point = (position: Position): string => {
  const [x, y] = project(position);
  return `${format(x)} ${format(y)}`;
};
const ringPath = (ring: Position[]): string => ring.length < 3
  ? ""
  : `M${ring.map(point).join("L")}Z`;
const multiPolygonPath = (geometry: MultiPolygonGeometry, predicate: (polygon: Position[][]) => boolean = () => true): string =>
  geometry.coordinates.filter(predicate).flatMap((polygon) => polygon.map(ringPath)).filter(Boolean).join("");
const multiLinePath = (geometry: MultiLineStringGeometry): string => geometry.coordinates
  .filter((line) => line.length >= 2)
  .map((line) => `M${line.map(point).join("L")}`)
  .join("");
const polygonBounds = (polygon: Position[][]): [number, number, number, number] => {
  const positions = polygon.flat();
  return [
    Math.min(...positions.map(([longitude]) => longitude)),
    Math.min(...positions.map(([, latitude]) => latitude)),
    Math.max(...positions.map(([longitude]) => longitude)),
    Math.max(...positions.map(([, latitude]) => latitude)),
  ];
};
const projectedGeometryBounds = (geometry: MultiPolygonGeometry): [number, number, number, number] => {
  const positions = geometry.coordinates.flat(2).map(project);
  return [
    Number(Math.min(...positions.map(([x]) => x)).toFixed(2)),
    Number(Math.min(...positions.map(([, y]) => y)).toFixed(2)),
    Number(Math.max(...positions.map(([x]) => x)).toFixed(2)),
    Number(Math.max(...positions.map(([, y]) => y)).toFixed(2)),
  ];
};

const labelOffsets: Partial<Record<ChinaProvinceLevelRegionId, readonly [number, number]>> = {
  "cn-beijing": [138, -29],
  "cn-tianjin": [170, -7],
  "cn-hebei": [-42, 3],
  "cn-shanghai": [140, -5],
  "cn-jiangsu": [149, -32],
  "cn-zhejiang": [141, 19],
  "cn-anhui": [-28, 14],
  "cn-fujian": [126, 11],
  "cn-jiangxi": [-22, 15],
  "cn-shandong": [174, -2],
  "cn-ningxia": [-32, -22],
  "cn-chongqing": [24, 15],
  "cn-hainan": [-48, 43],
  "cn-taiwan": [119, 14],
  "cn-hong-kong": [219, 14],
  "cn-macao": [-110, 38],
};

const pathByRegionId = new Map<ChinaProvinceLevelRegionId, string>();
const featureByRegionId = new Map<ChinaProvinceLevelRegionId, Feature>();
const regions = regionFeatures.map((feature) => {
  const region = regionByName.get(feature.properties.name);
  if (!region) throw new Error(`官方响应包含未识别的省级单位：${feature.properties.name}`);
  const geometry = feature.geometry as MultiPolygonGeometry;
  const path = multiPolygonPath(geometry);
  if (!path) throw new Error(`${region.name} 缺少可渲染几何`);
  pathByRegionId.set(region.id, path);
  featureByRegionId.set(region.id, feature);
  const approvedLabelAnchor = project([feature.properties.lng, feature.properties.lat]);
  return {
    id: region.id,
    path,
    bounds: projectedGeometryBounds(geometry),
    approvedLabel: region.name,
    approvedLabelAnchor,
    ...(labelOffsets[region.id] ? {approvedLabelOffset: labelOffsets[region.id]} : {}),
  };
});

const paths = (ids: readonly ChinaProvinceLevelRegionId[]): string => ids.map((id) => pathByRegionId.get(id) ?? "").join("");
const allRegionIds = CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id);
const mainlandRegionIds = allRegionIds.filter((id) => !["cn-taiwan", "cn-hong-kong", "cn-macao"].includes(id));
const hainan = featureByRegionId.get("cn-hainan")!.geometry as MultiPolygonGeometry;
const taiwan = featureByRegionId.get("cn-taiwan")!.geometry as MultiPolygonGeometry;
const southChinaSeaIslands = multiPolygonPath(hainan, (polygon) => polygonBounds(polygon)[1] < 18);
const diaoyuAndAffiliatedIslands = multiPolygonPath(taiwan, (polygon) => polygonBounds(polygon)[2] > 123);
if (!southChinaSeaIslands) throw new Error("官方海南省几何未识别出南海诸岛组成部分");
if (!diaoyuAndAffiliatedIslands) throw new Error("官方台湾省几何未识别出钓鱼岛及其附属岛屿组成部分");
const officialBoundaryLines = boundaryFeatures.map((feature) => multiLinePath(feature.geometry as MultiLineStringGeometry)).join("");

const lockedArtwork = [
  {id: "national-territory", path: paths(allRegionIds)},
  {id: "mainland", path: paths(mainlandRegionIds)},
  {id: "taiwan-province", path: paths(["cn-taiwan"])},
  {id: "hong-kong-sar", path: paths(["cn-hong-kong"])},
  {id: "macao-sar", path: paths(["cn-macao"])},
  {id: "south-china-sea-islands", path: southChinaSeaIslands},
  {id: "diaoyu-island-and-affiliated-islands", path: diaoyuAndAffiliatedIslands},
  {id: "approved-national-boundary", path: `${paths(allRegionIds)}${officialBoundaryLines}`},
  {id: "approved-provincial-boundaries", path: paths(allRegionIds)},
] as const;
if (lockedArtwork.length !== CHINA_MAP_LOCKED_ELEMENTS.length) throw new Error("不可变主权要素集合生成失败");

const artworkSha256 = fingerprintChinaMapDevelopmentArtworkContent(regions, lockedArtwork);
const accessedDate = getArgument("accessed-date") ?? chinaDate();
const developmentArtwork = developmentChinaMapArtworkSchema.parse({
  developmentOnly: true,
  manifest: {
    schemaVersion: 1,
    datasetId: "tianditu-administrative-division-level2-development",
    title: "天地图中华人民共和国省级行政区划 level=2 本地开发候选",
    jurisdiction: "中华人民共和国",
    permittedUseTerritory: "中华人民共和国境内",
    source: {
      authorityName: "国家地理信息公共服务平台（天地图）",
      productName: "行政区划服务 · 中华人民共和国 level=2",
      version: getArgument("version") ?? "GS-2024-0650-level2-api-snapshot",
      sourceUrl: getArgument("url") ?? SOURCE_URL,
      accessedDate,
      mapApprovalNumber: getArgument("approval-number") ?? "GS（2024）0650号",
    },
    dataSafety: {
      classification: "public-map-data",
      nominalPositionAccuracyMeters: null,
      accuracyStatus: "pending-internal-legal-verification",
      offlineRuntimeOnly: true,
    },
    geometry: {
      format: "official-api-derived-svg-development-v1",
      sourceResponseSha256: createHash("sha256").update(decoded).digest("hex"),
      artworkSha256,
      projection: {
        id: "albers-equal-area-china-v1",
        name: "阿尔伯斯等面积圆锥投影（中国参数）",
        centralMeridian: 105,
        latitudeOfOrigin: 0,
        standardParallels: [25, 47],
      },
      viewBox: VIEW_BOX,
    },
    internalUseNotice: "仅限中华人民共和国境内制作，最终成片由法务审核",
  },
  regions,
  lockedArtwork,
});

await writeFile(getArgument("out") ? resolve(getArgument("out")!) : OUTPUT_PATH, `${JSON.stringify(developmentArtwork, null, 2)}\n`, "utf8");
process.stdout.write(`${JSON.stringify({
  status: "china-map-development-candidate-generated",
  source: developmentArtwork.manifest.source.sourceUrl,
  accessedDate,
  mapApprovalNumber: developmentArtwork.manifest.source.mapApprovalNumber,
  regions: developmentArtwork.regions.length,
  boundaryFeatures: boundaryFeatures.length,
  sourceResponseSha256: developmentArtwork.manifest.geometry.sourceResponseSha256,
  artworkSha256,
  projection: developmentArtwork.manifest.geometry.projection,
  output: getArgument("out") ? resolve(getArgument("out")!) : OUTPUT_PATH,
  outputMode: "production-asset-final-film-review-required",
  visualWatermarkApplied: false,
  formalReleasePackagingAllowed: false,
  internalMacTestPackagingAllowed: true,
}, null, 2)}\n`);
