import {z} from "zod";
import {
  CHINA_PROVINCE_LEVEL_REGIONS,
  CHINA_MAP_LOCKED_ELEMENTS,
  INSTALLED_CHINA_MAP_ARTWORK,
  chinaProvinceLevelRegionIdSchema,
  fingerprintChinaMapReviewContent,
  getChinaMapArtworkSourceSha256,
  type RenderableChinaMapArtwork,
} from "../../../packages/china-map-data/src";
import {
  defineTemplateManifest,
  type TemplateExportContext,
  type TemplateManifest,
} from "../../../packages/template-sdk/src";
import {
  CHINA_MAP_VIEW_MODES,
  CHINA_MAP_VIEW_MODE_VALUES,
  getChinaMapActiveRegionIds,
  getChinaMapScopeDescription,
  isChinaMapBusinessRegionMode,
} from "../../remotion/china-map/view-modes";

const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/iu, "颜色必须是不可透明的 #RRGGBB，避免隐藏地图要素");
const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/u, "必须是小写 SHA-256");

const regionDatumSchema = z.object({
  regionId: chinaProvinceLevelRegionIdSchema,
  color: colorSchema,
  order: z.number().int().min(0).max(33),
  value: z.number().finite(),
});

export const chinaProvinceMapSchema = z.object({
  title: z.string().max(40),
  viewMode: z.enum(CHINA_MAP_VIEW_MODE_VALUES),
  provinceModuleId: chinaProvinceLevelRegionIdSchema,
  provinceFraming: z.enum(["shared-full-map", "focused-region"]).default("shared-full-map"),
  datasetId: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/u),
  datasetSourceSha256: sha256Schema,
  datasetArtworkSha256: sha256Schema,
  datasetPackageFingerprint: sha256Schema,
  regions: z.array(regionDatumSchema).max(CHINA_PROVINCE_LEVEL_REGIONS.length),
  defaultFill: colorSchema,
  boundaryColor: colorSchema,
  labelColor: colorSchema,
  accentColor: colorSchema,
  showLabels: z.boolean().default(true),
  animation: z.enum(["fade", "color-wipe", "pulse"]),
  staggerFrames: z.number().int().min(0).max(30),
  revealFrames: z.number().int().min(1).max(120),
}).superRefine((props, context) => {
  const ids = props.regions.map((region) => region.regionId);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({code: "custom", path: ["regions"], message: "同一省级行政单位只能出现一次"});
  }
  const orders = props.regions.map((region) => region.order);
  if (new Set(orders).size !== orders.length) {
    context.addIssue({code: "custom", path: ["regions"], message: "区域动画顺序不得重复"});
  }
});

export type ChinaProvinceMapProps = z.infer<typeof chinaProvinceMapSchema>;

export const getChinaMapModularCoordinateSystem = (
  props: Pick<ChinaProvinceMapProps, "viewMode" | "provinceFraming">,
): "shared-official-full-map-viewbox" | "official-province-local-fit" => (
  props.viewMode === "province-module" && props.provinceFraming === "focused-region"
    ? "official-province-local-fit"
    : "shared-official-full-map-viewbox"
);

const installedArtwork = INSTALLED_CHINA_MAP_ARTWORK;

export const getChinaProvinceMapContentFingerprint = (
  props: ChinaProvinceMapProps,
  context: TemplateExportContext,
): string => {
  const activeRegionIds = getChinaMapActiveRegionIds(props.viewMode, props.provinceModuleId);
  return fingerprintChinaMapReviewContent({
    schema: "motioner-china-province-map-review-v4",
    datasetId: props.datasetId,
    datasetSourceSha256: props.datasetSourceSha256,
    datasetArtworkSha256: props.datasetArtworkSha256,
    datasetPackageFingerprint: props.datasetPackageFingerprint,
    title: props.title,
    view: {
      mode: props.viewMode,
      provinceModuleId: props.provinceModuleId,
      provinceFraming: props.provinceFraming,
      activeRegionIds,
      modularCoordinateSystem: getChinaMapModularCoordinateSystem(props),
      businessGroupingIsAdministrativeDivision: false,
    },
    regions: [...props.regions]
      .sort((left, right) => left.regionId.localeCompare(right.regionId, "en"))
      .map((region) => ({...region, color: region.color.toLowerCase()})),
    appearance: {
      defaultFill: props.defaultFill.toLowerCase(),
      boundaryColor: props.boundaryColor.toLowerCase(),
      labelColor: props.labelColor.toLowerCase(),
      accentColor: props.accentColor.toLowerCase(),
      showLabels: props.showLabels,
    },
    animation: {
      kind: props.animation,
      staggerFrames: props.staggerFrames,
      revealFrames: props.revealFrames,
    },
    canvas: {
      width: context.width,
      height: context.height,
      durationInFrames: context.durationInFrames,
      fps: context.fps,
    },
  });
};

export const validateChinaProvinceMapExport = (
  props: ChinaProvinceMapProps,
  context: TemplateExportContext,
  artwork: RenderableChinaMapArtwork | null = INSTALLED_CHINA_MAP_ARTWORK,
): string | null => {
  if (artwork && (
    props.datasetId !== artwork.manifest.datasetId
    || props.datasetSourceSha256 !== getChinaMapArtworkSourceSha256(artwork)
    || props.datasetArtworkSha256 !== artwork.manifest.geometry.artworkSha256
    || props.datasetPackageFingerprint !== fingerprintChinaMapReviewContent(artwork)
  )) {
    return "中国地图项目绑定的底图与当前安装包授权底图不一致";
  }
  if (!artwork) return "当前安装包未包含可追溯的中国地图数据";
  getChinaProvinceMapContentFingerprint(props, context);
  return null;
};

export const getChinaProvinceMapFinalFilmReviewAudit = (
  props: ChinaProvinceMapProps,
  context: TemplateExportContext,
  artwork: RenderableChinaMapArtwork | null = INSTALLED_CHINA_MAP_ARTWORK,
) => {
  if (!artwork) throw new Error("当前安装包未包含可追溯的中国地图数据");
  const validationError = validateChinaProvinceMapExport(props, context, artwork);
  if (validationError) throw new Error(validationError);
  return {
    schemaVersion: 2,
    workflow: "final-film-legal-review-after-compositing",
    assetStatus: "production-asset",
    finalFilmLegalReviewRequired: true,
    visualWatermarkApplied: false,
    permittedUseTerritory: artwork.manifest.permittedUseTerritory,
    datasetId: props.datasetId,
    source: artwork.manifest.source,
    datasetSourceSha256: props.datasetSourceSha256,
    datasetArtworkSha256: props.datasetArtworkSha256,
    datasetPackageFingerprint: props.datasetPackageFingerprint,
    contentFingerprint: getChinaProvinceMapContentFingerprint(props, context),
    view: {
      mode: props.viewMode,
      label: getChinaMapScopeDescription(props.viewMode, props.provinceModuleId, props.provinceFraming),
      labelsVisible: props.showLabels,
      provinceModuleId: props.provinceModuleId,
      provinceFraming: props.provinceFraming,
      activeRegionIds: [...getChinaMapActiveRegionIds(props.viewMode, props.provinceModuleId)],
      modularCoordinateSystem: getChinaMapModularCoordinateSystem(props),
      businessGroupingIsAdministrativeDivision: false,
      businessGroupingNoticeRequired: isChinaMapBusinessRegionMode(props.viewMode),
    },
    lockedElements: [...CHINA_MAP_LOCKED_ELEMENTS],
  } as const;
};

export const chinaProvinceMapManifest = defineTemplateManifest<ChinaProvinceMapProps>({
  id: "china-province-map",
  compositionId: "ChinaProvinceMap",
  version: "0.4.0",
  name: "中国省级行政区地图",
  category: "information",
  tags: ["中国地图", "省级行政区", "数据地图", "境内使用"],
  description: "使用来源和哈希可追溯的固定中国地图底图制作正常透明动画；最终合成成片由法务审核。",
  schema: chinaProvinceMapSchema,
  defaultProps: {
    title: "全国区域数据",
    viewMode: "existing",
    provinceModuleId: "cn-beijing",
    provinceFraming: "shared-full-map",
    datasetId: installedArtwork?.manifest.datasetId ?? "authorized-dataset-pending",
    datasetSourceSha256: installedArtwork ? getChinaMapArtworkSourceSha256(installedArtwork) : "0".repeat(64),
    datasetArtworkSha256: installedArtwork?.manifest.geometry.artworkSha256 ?? "0".repeat(64),
    datasetPackageFingerprint: installedArtwork
      ? fingerprintChinaMapReviewContent(installedArtwork)
      : "0".repeat(64),
    regions: [
      {regionId: "cn-beijing", color: "#E2231A", order: 0, value: 100},
      {regionId: "cn-shanghai", color: "#FFB020", order: 1, value: 88},
      {regionId: "cn-guangdong", color: "#47A7FF", order: 2, value: 76},
    ],
    defaultFill: "#263244",
    boundaryColor: "#F4F7FB",
    labelColor: "#F4F7FB",
    accentColor: "#E2231A",
    showLabels: true,
    animation: "color-wipe",
    staggerFrames: 3,
    revealFrames: 18,
  },
  fields: [
    {key: "title", label: "标题", section: "content", control: "text", maxLength: 40},
    {key: "showLabels", label: "显示行政区名称", section: "content", control: "boolean", help: "仅控制地图板块上的法定行政区名称及其引导线；边界、地图来源和底图审图号始终保留。"},
    {key: "viewMode", label: "地图视图 / 区域模块", section: "layout", control: "select", options: CHINA_MAP_VIEW_MODES.map((mode) => ({label: mode.label, value: mode.value})), help: "正俯视全图采用无透视的阿尔伯斯等面积圆锥投影；六大区域是业务展示分组，不是法定行政区划。"},
    {key: "provinceModuleId", label: "省级单独模块", section: "layout", control: "select", options: CHINA_PROVINCE_LEVEL_REGIONS.map((region) => ({label: region.name, value: region.id})), help: "仅在“省级行政单位单独模块”模式生效；边界几何始终使用内置官方来源数据。"},
    {key: "provinceFraming", label: "省级模块取景", section: "layout", control: "select", options: [
      {label: "全图坐标（拼接）", value: "shared-full-map"},
      {label: "单省自动铺满（重点展示）", value: "focused-region"},
    ], help: "全图坐标适合多省拼接；单省自动铺满适合突出某一省级行政区域。两者都不会修改边界路径。"},
    {
      key: "regions",
      label: "省级区域数据",
      section: "data",
      control: "data-array",
      minItems: 0,
      maxItems: CHINA_PROVINCE_LEVEL_REGIONS.length,
      columns: [
        {key: "regionId", label: "行政区", kind: "select", width: 1.4, options: CHINA_PROVINCE_LEVEL_REGIONS.map((region) => ({label: region.name, value: region.id}))},
        {key: "value", label: "数值", kind: "number", width: 0.65},
        {key: "color", label: "颜色", kind: "color", width: 0.6},
        {key: "order", label: "顺序", kind: "number", width: 0.55},
      ],
      newItem: {regionId: "cn-beijing", color: "#E2231A", order: 0, value: 0},
      createNewItem: (rows) => {
        const usedRegions = new Set(rows.map((row) => row.regionId));
        const usedOrders = new Set(rows.map((row) => row.order));
        const regionId = CHINA_PROVINCE_LEVEL_REGIONS.find((region) => !usedRegions.has(region.id))?.id ?? "cn-beijing";
        const order = Array.from({length: CHINA_PROVINCE_LEVEL_REGIONS.length}, (_value, index) => index)
          .find((candidate) => !usedOrders.has(candidate)) ?? 0;
        return {regionId, color: "#E2231A", order, value: 0};
      },
      help: "只能选择内置的 34 个省级行政单位；边界、名称和主权要素不可编辑。",
    },
    {key: "defaultFill", label: "默认填色", section: "style", control: "color"},
    {key: "boundaryColor", label: "边界色", section: "style", control: "color"},
    {key: "labelColor", label: "注记色", section: "style", control: "color"},
    {key: "accentColor", label: "强调色", section: "style", control: "color"},
    {key: "animation", label: "动画", section: "animation", control: "select", options: [
      {label: "淡入", value: "fade"},
      {label: "逐区填色", value: "color-wipe"},
      {label: "区域脉冲", value: "pulse"},
    ]},
    {key: "staggerFrames", label: "区域间隔", section: "animation", control: "number", min: 0, max: 30, step: 1, unit: "帧"},
    {key: "revealFrames", label: "显现时长", section: "animation", control: "number", min: 1, max: 120, step: 1, unit: "帧"},
  ],
  durationMode: "stretch",
  capabilities: {
    alpha: true,
    audio: false,
    mediaSlots: 0,
    minDurationFrames: 90,
    maxDurationFrames: 18_000,
    maxItems: CHINA_PROVINCE_LEVEL_REGIONS.length,
    supportedAspectRatios: ["16:9", "9:16", "1:1", "custom"],
    supportedExportPresetIds: ["prores-4444-premultiplied", "prores-4444", "prores-4444-xq", "png-sequence", "h264-review"],
  },
  stylePresets: [
    {id: "official-light", name: "清晰浅色", patch: {defaultFill: "#E8EDF4", boundaryColor: "#111820", labelColor: "#111820", accentColor: "#E2231A"}},
    {id: "official-dark", name: "清晰深色", patch: {defaultFill: "#263244", boundaryColor: "#F4F7FB", labelColor: "#F4F7FB", accentColor: "#E2231A"}},
    {id: "data-blue", name: "数据蓝", patch: {defaultFill: "#DCEBFA", boundaryColor: "#0B1623", labelColor: "#0B1623", accentColor: "#1668DC"}},
  ],
  migrations: [{
    from: "0.1.0",
    to: "0.2.0",
    migrate: (props) => chinaProvinceMapSchema.parse({
      ...props as object,
      viewMode: "existing",
      provinceModuleId: "cn-beijing",
      provinceFraming: "shared-full-map",
    }),
  }, {
    from: "0.2.0",
    to: "0.3.0",
    migrate: (props) => chinaProvinceMapSchema.parse({
      ...props as object,
      provinceFraming: "shared-full-map",
    }),
  }, {
    from: "0.3.0",
    to: "0.4.0",
    migrate: (props) => chinaProvinceMapSchema.parse({
      ...props as object,
      showLabels: true,
    }),
  }],
  composerAllowed: true,
  validateExport: validateChinaProvinceMapExport,
  preview: {accent: "#E2231A", label: "中国地图"},
});

const provinceMapTemplateSchema = (provinceId: typeof CHINA_PROVINCE_LEVEL_REGIONS[number]["id"]) =>
  chinaProvinceMapSchema.superRefine((props, context) => {
    if (props.viewMode !== "province-module") {
      context.addIssue({code: "custom", path: ["viewMode"], message: "独立省级地图必须使用省级模块视图"});
    }
    if (props.provinceModuleId !== provinceId) {
      context.addIssue({code: "custom", path: ["provinceModuleId"], message: "独立省级地图的行政区域不可替换"});
    }
    if (props.provinceFraming !== "focused-region") {
      context.addIssue({code: "custom", path: ["provinceFraming"], message: "独立省级地图必须自动取景到完整行政区域"});
    }
  });

const provinceMapFieldKeysToHide = new Set(["viewMode", "provinceModuleId", "provinceFraming", "regions"]);
const provinceMapFields = chinaProvinceMapManifest.fields.filter((field) => !provinceMapFieldKeysToHide.has(field.key));

const provinceCompositionId = (provinceId: string): string => `ChinaProvinceMap${provinceId
  .split("-")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join("")}`;

export const chinaProvinceMapModuleManifests: ReadonlyArray<TemplateManifest<ChinaProvinceMapProps>> =
  CHINA_PROVINCE_LEVEL_REGIONS.map((region) => {
    const schema = provinceMapTemplateSchema(region.id);
    const defaultProps = schema.parse({
      ...chinaProvinceMapManifest.defaultProps,
      title: `${region.name}区域展示`,
      viewMode: "province-module",
      provinceModuleId: region.id,
      provinceFraming: "focused-region",
      regions: [],
    });
    return defineTemplateManifest<ChinaProvinceMapProps>({
      ...chinaProvinceMapManifest,
      id: `china-province-map-${region.id}`,
      compositionId: provinceCompositionId(region.id),
      name: `${region.name}地图`,
      description: `使用不可编辑的官方来源边界，单独重点展示${region.name}；可进入自由编排。`,
      tags: ["中国地图", "省级行政区", region.name, "独立地图", "自由编排", "境内使用"],
      schema,
      defaultProps,
      fields: provinceMapFields,
      migrations: [{
        from: "0.3.0",
        to: "0.4.0",
        migrate: (props) => schema.parse({...props as object, showLabels: true}),
      }],
      capabilities: {...chinaProvinceMapManifest.capabilities, maxItems: 1},
      preview: {accent: "#E2231A", label: region.name},
      validateExport: (props, context) => {
        const fixed = schema.safeParse(props);
        if (!fixed.success) return `${region.name}地图的固定行政区域参数无效`;
        return validateChinaProvinceMapExport(fixed.data, context);
      },
    });
  });

const chinaProvinceMapTemplateIds = new Set([
  chinaProvinceMapManifest.id,
  ...chinaProvinceMapModuleManifests.map((manifest) => manifest.id),
]);

export const isChinaProvinceMapTemplateId = (templateId: string): boolean =>
  chinaProvinceMapTemplateIds.has(templateId);
