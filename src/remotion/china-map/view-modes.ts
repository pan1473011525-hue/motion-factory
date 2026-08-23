import {
  CHINA_PROVINCE_LEVEL_REGIONS,
  type ChinaProvinceLevelRegionId,
} from "../../../packages/china-map-data/src";

export const CHINA_MAP_VIEW_MODES = [
  {value: "existing", label: "现有视图（兼容）"},
  {value: "top-down-full", label: "正俯视图全图"},
  {value: "province-module", label: "省级行政单位单独模块"},
  {value: "region-northeast", label: "东北区域"},
  {value: "region-north", label: "华北区域"},
  {value: "region-central", label: "华中区域"},
  {value: "region-southeast", label: "东南区域"},
  {value: "region-southwest", label: "西南区域"},
  {value: "region-northwest", label: "西北区域"},
] as const;

export type ChinaMapViewMode = typeof CHINA_MAP_VIEW_MODES[number]["value"];

export const CHINA_MAP_VIEW_MODE_VALUES = CHINA_MAP_VIEW_MODES.map((mode) => mode.value) as [
  ChinaMapViewMode,
  ...ChinaMapViewMode[],
];

/**
 * These are Motioner presentation/business groups, not statutory administrative divisions.
 * Every province-level unit occurs exactly once so the six modules can be assembled into a
 * complete 34-unit business coverage view without modifying official geometry.
 */
export const CHINA_MAP_BUSINESS_REGION_GROUPS = {
  "region-northeast": ["cn-liaoning", "cn-jilin", "cn-heilongjiang"],
  "region-north": ["cn-beijing", "cn-tianjin", "cn-hebei", "cn-shanxi", "cn-inner-mongolia"],
  "region-central": ["cn-henan", "cn-hubei", "cn-hunan"],
  "region-southeast": [
    "cn-shanghai",
    "cn-jiangsu",
    "cn-zhejiang",
    "cn-anhui",
    "cn-fujian",
    "cn-jiangxi",
    "cn-shandong",
    "cn-guangdong",
    "cn-guangxi",
    "cn-hainan",
    "cn-taiwan",
    "cn-hong-kong",
    "cn-macao",
  ],
  "region-southwest": ["cn-chongqing", "cn-sichuan", "cn-guizhou", "cn-yunnan", "cn-tibet"],
  "region-northwest": ["cn-shaanxi", "cn-gansu", "cn-qinghai", "cn-ningxia", "cn-xinjiang"],
} as const satisfies Record<Exclude<ChinaMapViewMode, "existing" | "top-down-full" | "province-module">, ReadonlyArray<ChinaProvinceLevelRegionId>>;

const allRegionIds = CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id);
const groupedRegionIds = Object.values(CHINA_MAP_BUSINESS_REGION_GROUPS).flat();
if (
  groupedRegionIds.length !== allRegionIds.length
  || new Set(groupedRegionIds).size !== allRegionIds.length
  || allRegionIds.some((id) => !groupedRegionIds.includes(id))
) {
  throw new Error("中国地图六大业务区域必须无遗漏、无重复地覆盖全部 34 个省级行政单位");
}

export const getChinaMapViewModeLabel = (mode: ChinaMapViewMode): string =>
  CHINA_MAP_VIEW_MODES.find((candidate) => candidate.value === mode)?.label ?? mode;

export const getChinaMapActiveRegionIds = (
  mode: ChinaMapViewMode,
  provinceModuleId: ChinaProvinceLevelRegionId,
): ReadonlyArray<ChinaProvinceLevelRegionId> => {
  if (mode === "existing" || mode === "top-down-full") return allRegionIds;
  if (mode === "province-module") return [provinceModuleId];
  return CHINA_MAP_BUSINESS_REGION_GROUPS[mode];
};

export const isChinaMapBusinessRegionMode = (
  mode: ChinaMapViewMode,
): mode is keyof typeof CHINA_MAP_BUSINESS_REGION_GROUPS => mode.startsWith("region-");

export const getChinaMapScopeDescription = (
  mode: ChinaMapViewMode,
  provinceModuleId: ChinaProvinceLevelRegionId,
  provinceFraming: "shared-full-map" | "focused-region" = "shared-full-map",
): string => {
  if (mode === "province-module") {
    const name = CHINA_PROVINCE_LEVEL_REGIONS.find((region) => region.id === provinceModuleId)?.name ?? provinceModuleId;
    return provinceFraming === "focused-region"
      ? `${name}独立地图 · 自动铺满重点展示`
      : `${name}单独模块 · 与全图共用坐标，可直接拼接`;
  }
  if (isChinaMapBusinessRegionMode(mode)) return `${getChinaMapViewModeLabel(mode)} · 业务分组（非法定行政区划）`;
  return getChinaMapViewModeLabel(mode);
};
