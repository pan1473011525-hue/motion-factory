import {sha256} from "@noble/hashes/sha2.js";
import {bytesToHex, utf8ToBytes} from "@noble/hashes/utils.js";
import {z} from "zod";
import rawAuthorizedChinaMapArtwork from "../authorized/dataset.json";
import rawDevelopmentChinaMapArtwork from "../development/dataset.json";

export const CHINA_MAP_COMPLIANCE_PROFILE = {
  id: "prc-public-map-2023-2-motioner-v1",
  verifiedOn: "2026-08-13",
  reverifyBy: "2027-02-09",
  basis: [
    "中华人民共和国测绘法",
    "地图管理条例",
    "地图审核管理规定",
    "自然资规〔2023〕2号",
  ],
  sourceUrls: [
    "https://www.gov.cn/zhengce/zhengceku/2015-12/14/content_10403.htm",
    "https://www.mfa.gov.cn/web/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/dtdmxgfl/202303/P020230313585504979937.pdf",
    "https://www.fmprc.gov.cn/web/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/dtdmxgfl/202303/P020230313586143347764.pdf",
    "https://www.fmprc.gov.cn/web/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/ldbjchxgfl/202303/P020230313535012030290.pdf",
  ],
} as const;

export const assertChinaMapComplianceProfileCurrent = (now: Date): void => {
  if (!Number.isFinite(now.getTime())) throw new Error("中国地图合规复核时间无效");
  const endOfReviewDate = new Date(`${CHINA_MAP_COMPLIANCE_PROFILE.reverifyBy}T23:59:59.999+08:00`);
  if (now.getTime() > endOfReviewDate.getTime()) {
    throw new Error(`中国地图合规策略已超过复核期限 ${CHINA_MAP_COMPLIANCE_PROFILE.reverifyBy}，禁止继续构建真实地图功能`);
  }
};

export const CHINA_PROVINCE_LEVEL_REGIONS = [
  {id: "cn-beijing", name: "北京市"},
  {id: "cn-tianjin", name: "天津市"},
  {id: "cn-hebei", name: "河北省"},
  {id: "cn-shanxi", name: "山西省"},
  {id: "cn-inner-mongolia", name: "内蒙古自治区"},
  {id: "cn-liaoning", name: "辽宁省"},
  {id: "cn-jilin", name: "吉林省"},
  {id: "cn-heilongjiang", name: "黑龙江省"},
  {id: "cn-shanghai", name: "上海市"},
  {id: "cn-jiangsu", name: "江苏省"},
  {id: "cn-zhejiang", name: "浙江省"},
  {id: "cn-anhui", name: "安徽省"},
  {id: "cn-fujian", name: "福建省"},
  {id: "cn-jiangxi", name: "江西省"},
  {id: "cn-shandong", name: "山东省"},
  {id: "cn-henan", name: "河南省"},
  {id: "cn-hubei", name: "湖北省"},
  {id: "cn-hunan", name: "湖南省"},
  {id: "cn-guangdong", name: "广东省"},
  {id: "cn-guangxi", name: "广西壮族自治区"},
  {id: "cn-hainan", name: "海南省"},
  {id: "cn-chongqing", name: "重庆市"},
  {id: "cn-sichuan", name: "四川省"},
  {id: "cn-guizhou", name: "贵州省"},
  {id: "cn-yunnan", name: "云南省"},
  {id: "cn-tibet", name: "西藏自治区"},
  {id: "cn-shaanxi", name: "陕西省"},
  {id: "cn-gansu", name: "甘肃省"},
  {id: "cn-qinghai", name: "青海省"},
  {id: "cn-ningxia", name: "宁夏回族自治区"},
  {id: "cn-xinjiang", name: "新疆维吾尔自治区"},
  {id: "cn-taiwan", name: "台湾省"},
  {id: "cn-hong-kong", name: "香港特别行政区"},
  {id: "cn-macao", name: "澳门特别行政区"},
] as const;

export const chinaProvinceLevelRegionIdSchema = z.enum(
  CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id) as [
    typeof CHINA_PROVINCE_LEVEL_REGIONS[number]["id"],
    ...Array<typeof CHINA_PROVINCE_LEVEL_REGIONS[number]["id"]>,
  ],
);

export type ChinaProvinceLevelRegionId = z.infer<typeof chinaProvinceLevelRegionIdSchema>;

export const CHINA_MAP_LOCKED_ELEMENTS = [
  "national-territory",
  "mainland",
  "taiwan-province",
  "hong-kong-sar",
  "macao-sar",
  "south-china-sea-islands",
  "diaoyu-island-and-affiliated-islands",
  "approved-national-boundary",
  "approved-provincial-boundaries",
] as const;

export const chinaMapLockedElementSchema = z.enum(CHINA_MAP_LOCKED_ELEMENTS);

const sha256Schema = z.string().regex(/^[a-f0-9]{64}$/u, "必须是小写 SHA-256");
const dateSchema = z.iso.date();
const packageFileSchema = z.string().min(1).max(260).superRefine((value, context) => {
  if (value.startsWith("/") || value.includes("\\") || value.split("/").some((part) => part === ".." || part === "")) {
    context.addIssue({code: "custom", message: "数据包文件必须是包内安全相对路径"});
  }
});

export const chinaMapDatasetManifestSchema = z.object({
  schemaVersion: z.literal(1),
  datasetId: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/u),
  title: z.string().min(1).max(160),
  jurisdiction: z.literal("中华人民共和国"),
  permittedUseTerritory: z.literal("中华人民共和国境内"),
  compliance: z.object({
    profileId: z.literal(CHINA_MAP_COMPLIANCE_PROFILE.id),
    reviewedOn: dateSchema,
    reviewedBy: z.string().min(2).max(160),
    basis: z.array(z.enum(CHINA_MAP_COMPLIANCE_PROFILE.basis)).length(CHINA_MAP_COMPLIANCE_PROFILE.basis.length),
  }),
  source: z.object({
    authorityType: z.enum(["natural-resources-authority", "licensed-map-compilation-entity"]),
    authorityName: z.string().min(2).max(160),
    productName: z.string().min(2).max(200),
    version: z.string().min(1).max(80),
    sourceUrl: z.string().url(),
    publicationDate: dateSchema,
    accessedDate: dateSchema,
    mapApprovalNumber: z.string().min(3).max(80),
  }),
  authorization: z.object({
    status: z.literal("granted"),
    rightsHolder: z.string().min(2).max(160),
    reference: z.string().min(2).max(160),
    grantedDate: dateSchema,
    expiresOn: dateSchema.nullable(),
    permitsApplicationEmbedding: z.literal(true),
    permitsInstallerRedistribution: z.literal(true),
    permitsAnimatedDerivatives: z.literal(true),
    domesticUseOnly: z.literal(true),
    evidence: z.array(z.object({
      documentType: z.enum(["data-license", "redistribution-authorization", "source-map-review", "internal-legal-approval", "authority-response"]),
      file: packageFileSchema,
      sha256: sha256Schema,
      reference: z.string().min(2).max(160),
    })).min(1).max(20),
  }),
  dataSafety: z.object({
    classification: z.literal("public-map-data"),
    nominalPositionAccuracyMeters: z.number().finite().gt(10, "公开地图平面精度应当不优于 10 米（不含）"),
    containsRestrictedSurveyingData: z.literal(false),
    containsStateSecrets: z.literal(false),
    containsPersonalInformation: z.literal(false),
    offlineRuntimeOnly: z.literal(true),
  }),
  geometry: z.object({
    format: z.literal("approved-svg-v1"),
    file: packageFileSchema.refine((value) => value.toLowerCase().endsWith(".svg"), "底图源文件必须是 SVG"),
    sha256: sha256Schema,
    artworkSha256: sha256Schema,
    viewBox: z.tuple([
      z.number().finite(),
      z.number().finite(),
      z.number().positive(),
      z.number().positive(),
    ]),
    derivedFromApprovedArtwork: z.literal(true),
    boundaryGeometryImmutable: z.literal(true),
  }),
  regionIds: z.array(chinaProvinceLevelRegionIdSchema).length(CHINA_PROVINCE_LEVEL_REGIONS.length),
  lockedElements: z.array(chinaMapLockedElementSchema).length(CHINA_MAP_LOCKED_ELEMENTS.length),
  outputPolicy: z.object({
    finalFilmLegalReviewRequired: z.literal(true),
    productionAssetExportAllowed: z.literal(true),
    visualWatermarkRequired: z.literal(false),
    sourceApprovalNumberMustRemainVisible: z.literal(true),
    contentFingerprintRequired: z.literal(true),
  }),
}).superRefine((manifest, context) => {
  const actualBasis = new Set(manifest.compliance.basis);
  if (actualBasis.size !== CHINA_MAP_COMPLIANCE_PROFILE.basis.length || CHINA_MAP_COMPLIANCE_PROFILE.basis.some((basis) => !actualBasis.has(basis))) {
    context.addIssue({code: "custom", path: ["compliance", "basis"], message: "合规依据集合不完整或重复"});
  }
  if (manifest.compliance.reviewedOn < CHINA_MAP_COMPLIANCE_PROFILE.verifiedOn) {
    context.addIssue({code: "custom", path: ["compliance", "reviewedOn"], message: "数据包合规复核日期早于当前策略版本"});
  }
  if (manifest.source.publicationDate > manifest.source.accessedDate) {
    context.addIssue({code: "custom", path: ["source", "accessedDate"], message: "数据取得日期不得早于发布日期"});
  }
  if (manifest.authorization.grantedDate > manifest.compliance.reviewedOn) {
    context.addIssue({code: "custom", path: ["compliance", "reviewedOn"], message: "内部合规复核不得早于授权日期"});
  }
  if (manifest.authorization.expiresOn && manifest.authorization.expiresOn < manifest.authorization.grantedDate) {
    context.addIssue({code: "custom", path: ["authorization", "expiresOn"], message: "授权到期日不得早于授权日期"});
  }
  const evidenceTypes = new Set(manifest.authorization.evidence.map((evidence) => evidence.documentType));
  for (const required of ["data-license", "redistribution-authorization", "source-map-review"] as const) {
    if (!evidenceTypes.has(required)) {
      context.addIssue({code: "custom", path: ["authorization", "evidence"], message: `缺少强制合规凭证：${required}`});
    }
  }
  const actualRegions = new Set(manifest.regionIds);
  for (const region of CHINA_PROVINCE_LEVEL_REGIONS) {
    if (!actualRegions.has(region.id)) {
      context.addIssue({code: "custom", path: ["regionIds"], message: `缺少省级行政单位：${region.name}`});
    }
  }
  if (actualRegions.size !== CHINA_PROVINCE_LEVEL_REGIONS.length) {
    context.addIssue({code: "custom", path: ["regionIds"], message: "省级行政单位不得重复"});
  }

  const actualLockedElements = new Set(manifest.lockedElements);
  for (const element of CHINA_MAP_LOCKED_ELEMENTS) {
    if (!actualLockedElements.has(element)) {
      context.addIssue({code: "custom", path: ["lockedElements"], message: `缺少不可变主权要素：${element}`});
    }
  }
  if (actualLockedElements.size !== CHINA_MAP_LOCKED_ELEMENTS.length) {
    context.addIssue({code: "custom", path: ["lockedElements"], message: "不可变主权要素不得重复"});
  }
});

export type ChinaMapDatasetManifest = z.infer<typeof chinaMapDatasetManifestSchema>;

export const assertChinaMapDatasetAuthorizationCurrent = (
  manifest: ChinaMapDatasetManifest,
  now: Date,
): void => {
  if (!Number.isFinite(now.getTime())) throw new Error("中国地图授权有效期校验时间无效");
  if (!manifest.authorization.expiresOn) return;
  const endOfAuthorizationDate = new Date(`${manifest.authorization.expiresOn}T23:59:59.999+08:00`);
  if (now.getTime() > endOfAuthorizationDate.getTime()) {
    throw new Error(`中国地图数据授权已于 ${manifest.authorization.expiresOn} 到期，禁止继续验证或构建`);
  }
};

export const parseChinaMapDatasetManifest = (value: unknown): ChinaMapDatasetManifest =>
  chinaMapDatasetManifestSchema.parse(value);

export const chinaMapRegionName = (id: ChinaProvinceLevelRegionId): string =>
  CHINA_PROVINCE_LEVEL_REGIONS.find((region) => region.id === id)?.name ?? id;

const svgPathSchema = z.string().trim().min(1).max(5_000_000);
const chinaMapArtworkBoundsSchema = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]).refine(([minimumX, minimumY, maximumX, maximumY]) => (
  maximumX > minimumX && maximumY > minimumY
), "地图区域边界框必须具有正宽度和正高度");

const chinaMapRegionArtworkSchema = z.object({
  id: chinaProvinceLevelRegionIdSchema,
  path: svgPathSchema,
  bounds: chinaMapArtworkBoundsSchema,
  approvedLabel: z.string().min(1).max(40),
  approvedLabelPath: svgPathSchema,
});

const developmentChinaMapRegionArtworkSchema = z.object({
  id: chinaProvinceLevelRegionIdSchema,
  path: svgPathSchema,
  bounds: chinaMapArtworkBoundsSchema,
  approvedLabel: z.string().min(1).max(40),
  approvedLabelAnchor: z.tuple([z.number().finite(), z.number().finite()]),
  approvedLabelOffset: z.tuple([z.number().finite(), z.number().finite()]).optional(),
});

const chinaMapLockedArtworkSchema = z.object({
  id: chinaMapLockedElementSchema,
  path: svgPathSchema,
});

export const approvedChinaMapArtworkSchema = z.object({
  manifest: chinaMapDatasetManifestSchema,
  regions: z.array(chinaMapRegionArtworkSchema).length(CHINA_PROVINCE_LEVEL_REGIONS.length),
  lockedArtwork: z.array(chinaMapLockedArtworkSchema).length(CHINA_MAP_LOCKED_ELEMENTS.length),
}).superRefine((artwork, context) => {
  const regionIds = new Set(artwork.regions.map((region) => region.id));
  for (const region of CHINA_PROVINCE_LEVEL_REGIONS) {
    if (!regionIds.has(region.id)) {
      context.addIssue({code: "custom", path: ["regions"], message: `几何缺少省级行政单位：${region.name}`});
    }
  }
  for (const region of artwork.regions) {
    const officialName = chinaMapRegionName(region.id);
    if (region.approvedLabel !== officialName) {
      context.addIssue({code: "custom", path: ["regions"], message: `${officialName} 的法定注记文本不得修改`});
    }
  }
  if (regionIds.size !== CHINA_PROVINCE_LEVEL_REGIONS.length) {
    context.addIssue({code: "custom", path: ["regions"], message: "省级行政单位几何不得重复"});
  }

  const lockedIds = new Set(artwork.lockedArtwork.map((element) => element.id));
  for (const element of CHINA_MAP_LOCKED_ELEMENTS) {
    if (!lockedIds.has(element)) {
      context.addIssue({code: "custom", path: ["lockedArtwork"], message: `几何缺少不可变主权要素：${element}`});
    }
  }
  if (lockedIds.size !== CHINA_MAP_LOCKED_ELEMENTS.length) {
    context.addIssue({code: "custom", path: ["lockedArtwork"], message: "不可变主权要素几何不得重复"});
  }
  const actualArtworkSha256 = fingerprintChinaMapArtworkContent(artwork.regions, artwork.lockedArtwork);
  if (actualArtworkSha256 !== artwork.manifest.geometry.artworkSha256) {
    context.addIssue({code: "custom", path: ["manifest", "geometry", "artworkSha256"], message: "运行时地图几何与授权清单哈希不一致"});
  }
});

export type ApprovedChinaMapArtwork = z.infer<typeof approvedChinaMapArtworkSchema>;

export const parseApprovedChinaMapArtwork = (value: unknown): ApprovedChinaMapArtwork =>
  approvedChinaMapArtworkSchema.parse(value);

/**
 * A local-only slot for completing editor and visual work before internal legal
 * signs the production data package. Production preflight rejects this slot.
 */
export const developmentChinaMapArtworkSchema = z.object({
  developmentOnly: z.literal(true),
  manifest: z.object({
    schemaVersion: z.literal(1),
    datasetId: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/u),
    title: z.string().min(1).max(160),
    jurisdiction: z.literal("中华人民共和国"),
    permittedUseTerritory: z.literal("中华人民共和国境内"),
    source: z.object({
      authorityName: z.string().min(2).max(160),
      productName: z.string().min(2).max(200),
      version: z.string().min(1).max(80),
      sourceUrl: z.string().url(),
      accessedDate: dateSchema,
      mapApprovalNumber: z.string().min(3).max(80),
    }),
    dataSafety: z.object({
      classification: z.literal("public-map-data"),
      nominalPositionAccuracyMeters: z.null(),
      accuracyStatus: z.literal("pending-internal-legal-verification"),
      offlineRuntimeOnly: z.literal(true),
    }),
    geometry: z.object({
      format: z.literal("official-api-derived-svg-development-v1"),
      sourceResponseSha256: sha256Schema,
      artworkSha256: sha256Schema,
      projection: z.object({
        id: z.literal("albers-equal-area-china-v1"),
        name: z.literal("阿尔伯斯等面积圆锥投影（中国参数）"),
        centralMeridian: z.literal(105),
        latitudeOfOrigin: z.literal(0),
        standardParallels: z.tuple([z.literal(25), z.literal(47)]),
      }),
      viewBox: z.tuple([
        z.number().finite(),
        z.number().finite(),
        z.number().positive(),
        z.number().positive(),
      ]),
    }),
    internalUseNotice: z.literal("仅限中华人民共和国境内制作，最终成片由法务审核"),
  }),
  regions: z.array(developmentChinaMapRegionArtworkSchema).length(CHINA_PROVINCE_LEVEL_REGIONS.length),
  lockedArtwork: z.array(chinaMapLockedArtworkSchema).length(CHINA_MAP_LOCKED_ELEMENTS.length),
}).superRefine((artwork, context) => {
  const regionIds = new Set(artwork.regions.map((region) => region.id));
  for (const region of CHINA_PROVINCE_LEVEL_REGIONS) {
    const match = artwork.regions.find((candidate) => candidate.id === region.id);
    if (!match) {
      context.addIssue({code: "custom", path: ["regions"], message: `开发候选几何缺少省级行政单位：${region.name}`});
    } else if (match.approvedLabel !== region.name) {
      context.addIssue({code: "custom", path: ["regions"], message: `${region.name} 的法定注记文本不得修改`});
    }
  }
  if (regionIds.size !== CHINA_PROVINCE_LEVEL_REGIONS.length) {
    context.addIssue({code: "custom", path: ["regions"], message: "开发候选省级几何不得重复"});
  }
  const lockedIds = new Set(artwork.lockedArtwork.map((element) => element.id));
  if (lockedIds.size !== CHINA_MAP_LOCKED_ELEMENTS.length || CHINA_MAP_LOCKED_ELEMENTS.some((id) => !lockedIds.has(id))) {
    context.addIssue({code: "custom", path: ["lockedArtwork"], message: "开发候选不可变主权要素集合不完整或重复"});
  }
  const actualArtworkSha256 = fingerprintChinaMapDevelopmentArtworkContent(artwork.regions, artwork.lockedArtwork);
  if (actualArtworkSha256 !== artwork.manifest.geometry.artworkSha256) {
    context.addIssue({code: "custom", path: ["manifest", "geometry", "artworkSha256"], message: "开发候选运行时地图几何哈希不一致"});
  }
});

export type DevelopmentChinaMapArtwork = z.infer<typeof developmentChinaMapArtworkSchema>;
export type RenderableChinaMapArtwork = ApprovedChinaMapArtwork | DevelopmentChinaMapArtwork;

export const parseDevelopmentChinaMapArtwork = (value: unknown): DevelopmentChinaMapArtwork =>
  developmentChinaMapArtworkSchema.parse(value);

export const parseRenderableChinaMapArtwork = (value: unknown): RenderableChinaMapArtwork => {
  const development = developmentChinaMapArtworkSchema.safeParse(value);
  return development.success ? development.data : parseApprovedChinaMapArtwork(value);
};

export const isDevelopmentChinaMapArtwork = (
  artwork: RenderableChinaMapArtwork,
): artwork is DevelopmentChinaMapArtwork => "developmentOnly" in artwork;

export const getChinaMapArtworkSourceSha256 = (artwork: RenderableChinaMapArtwork): string =>
  isDevelopmentChinaMapArtwork(artwork)
    ? artwork.manifest.geometry.sourceResponseSha256
    : artwork.manifest.geometry.sha256;

const canonicalizeForFingerprint = (value: unknown): string => {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("地图内容指纹不得包含非有限数值");
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalizeForFingerprint).join(",")}]`;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort((left, right) => left.localeCompare(right, "en"))
      .map((key) => {
        const nested = record[key];
        if (nested === undefined) throw new Error(`地图内容指纹字段 ${key} 不得为 undefined`);
        return `${JSON.stringify(key)}:${canonicalizeForFingerprint(nested)}`;
      });
    return `{${entries.join(",")}}`;
  }
  throw new Error("地图内容指纹只能包含 JSON 数据");
};

/** Browser/Node deterministic SHA-256 used to trace the exact asset into the final-film legal review. */
export const fingerprintChinaMapReviewContent = (value: unknown): string =>
  bytesToHex(sha256(utf8ToBytes(canonicalizeForFingerprint(value))));

export const fingerprintChinaMapArtworkContent = (
  regions: ReadonlyArray<{id: ChinaProvinceLevelRegionId; path: string; bounds: readonly [number, number, number, number]; approvedLabel: string; approvedLabelPath: string}>,
  lockedArtwork: ReadonlyArray<{id: typeof CHINA_MAP_LOCKED_ELEMENTS[number]; path: string}>,
): string => fingerprintChinaMapReviewContent({
  schema: "motioner-approved-china-map-artwork-v2",
  regions: [...regions].sort((left, right) => left.id.localeCompare(right.id, "en")),
  lockedArtwork: [...lockedArtwork].sort((left, right) => left.id.localeCompare(right.id, "en")),
});

export const fingerprintChinaMapDevelopmentArtworkContent = (
  regions: ReadonlyArray<{
    id: ChinaProvinceLevelRegionId;
    path: string;
    bounds: readonly [number, number, number, number];
    approvedLabel: string;
    approvedLabelAnchor: readonly [number, number];
    approvedLabelOffset?: readonly [number, number];
  }>,
  lockedArtwork: ReadonlyArray<{id: typeof CHINA_MAP_LOCKED_ELEMENTS[number]; path: string}>,
): string => fingerprintChinaMapReviewContent({
  schema: "motioner-development-china-map-artwork-v2",
  regions: [...regions].sort((left, right) => left.id.localeCompare(right.id, "en")),
  lockedArtwork: [...lockedArtwork].sort((left, right) => left.id.localeCompare(right.id, "en")),
});

const rawAuthorizedArtwork: unknown = rawAuthorizedChinaMapArtwork;

/** Null keeps the template out of the product until the authorized package gate succeeds. */
export const AUTHORIZED_CHINA_MAP_ARTWORK: ApprovedChinaMapArtwork | null = rawAuthorizedArtwork === null
  ? null
  : parseApprovedChinaMapArtwork(rawAuthorizedArtwork);

const rawDevelopmentArtwork: unknown = rawDevelopmentChinaMapArtwork;

/** Official-source test slot for macOS development; formal release preflight always rejects it. */
export const DEVELOPMENT_CHINA_MAP_ARTWORK: DevelopmentChinaMapArtwork | null = rawDevelopmentArtwork === null
  ? null
  : parseDevelopmentChinaMapArtwork(rawDevelopmentArtwork);

if (AUTHORIZED_CHINA_MAP_ARTWORK && DEVELOPMENT_CHINA_MAP_ARTWORK) {
  throw new Error("授权中国地图数据与开发候选数据不得同时安装");
}

export const INSTALLED_CHINA_MAP_ARTWORK: RenderableChinaMapArtwork | null =
  AUTHORIZED_CHINA_MAP_ARTWORK ?? DEVELOPMENT_CHINA_MAP_ARTWORK;
