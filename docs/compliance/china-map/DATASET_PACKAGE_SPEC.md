# Motioner 中国省级地图授权数据包规范 v1

本规范用于向自然资源主管部门或依法具有相应地图编制测绘资质的供方说明 Motioner 所需交付物。它不是地图数据，也不授权任何数据使用。

## 1. 目录与格式

```text
authorized-dataset-package/
├── dataset.json                 UTF-8，JSON
├── source/approved.svg          获审或审核交付的源 SVG
└── evidence/
    ├── data-license.pdf         数据使用许可
    ├── redistribution.pdf      应用嵌入、安装包再分发、动画派生授权
    └── source-map-review.pdf    源底图审图号对应的审核材料
```

凭证可以由同一正式文件覆盖多个事项，但 `dataset.json` 必须分别以 `data-license`、`redistribution-authorization` 和 `source-map-review` 类型引用。每个被引用文件都要填写小写 SHA-256。工具拒绝绝对路径、`..`、反斜杠、符号链接、缺失文件和哈希不一致。

## 2. 顶层结构

`dataset.json` 包含：

- `manifest`：来源、审图号、授权、公开安全声明、源文件哈希、运行时图形哈希、完整区域及强制要素清单。
- `regions`：恰好 34 个省级行政单位的固定区域路径和固定法定注记字形。
- `lockedArtwork`：恰好包含协议规定的全部不可变主权及边界图形。

所有 SVG path 均使用源 SVG 的 `viewBox` 坐标，不允许运行时 transform、外部 `<use>`、图片、字体、脚本、滤镜或网络资源。

## 3. `manifest`

关键字段：

| 字段 | 要求 |
|---|---|
| `schemaVersion` | 固定为 `1` |
| `datasetId` | 稳定、小写、短横线 ID |
| `jurisdiction` | 固定为 `中华人民共和国` |
| `permittedUseTerritory` | 固定为 `中华人民共和国境内` |
| `compliance.*` | 必须引用代码当前合规策略版本、复核日期、负责人及完整依据集合 |
| `source.authorityType` | `natural-resources-authority` 或 `licensed-map-compilation-entity` |
| `source.*` | 发布单位、产品名、独立版本号、公开 URL、发布日期、获取日期、审图号 |
| `authorization.*` | 明确允许应用嵌入、安装包再分发、动画派生且仅境内使用；`expiresOn` 为到期日或 `null` |
| `authorization.evidence` | 必须覆盖数据许可、再分发/动画派生授权和源底图审核三类凭证 |
| `dataSafety.classification` | 固定为 `public-map-data` |
| `dataSafety.nominalPositionAccuracyMeters` | 严格大于 10；对应“平面精度应当不优于 10 米（不含）”，具体仍以现行法规和审核意见为准 |
| `dataSafety.containsRestrictedSurveyingData` | 固定为 `false` |
| `dataSafety.containsStateSecrets` | 固定为 `false` |
| `dataSafety.containsPersonalInformation` | 固定为 `false` |
| `dataSafety.offlineRuntimeOnly` | 固定为 `true` |
| `geometry.file` / `sha256` | 获审源 SVG 相对路径及文件 SHA-256 |
| `geometry.artworkSha256` | 对 34 区路径、法定注记轮廓和不可变图形规范化计算的 SHA-256 |
| `geometry.viewBox` | 与获审源 SVG 完全一致的 `[x,y,width,height]` |
| `regionIds` | 恰好为 Motioner 规定的 34 个稳定 ID，不缺失、不重复 |
| `lockedElements` | 恰好为协议规定的全部强制要素，不缺失、不重复 |

清单声明只用于自动拒绝明显不合格包，不能代替对许可证、测绘成果和审核文件原件的人工核验。

Motioner 还会对解析后的完整 `dataset.json` 计算规范化 `datasetPackageFingerprint`。该指纹包含全部许可和源底图审核证据的文件哈希，并写入地图项目和导出 sidecar；数据包中的任何字段或证据哈希变化都会产生不同指纹。

验证和构建会按中国标准时间检查授权到期日。已过期的包会被拒绝；发布日期、取得日期、授权日期和内部复核日期的先后关系不合法也会被 Schema 拒绝。

## 4. `regions`

每个元素：

```json
{
  "id": "cn-beijing",
  "path": "经审核的区域 SVG path",
  "approvedLabel": "北京市",
  "approvedLabelPath": "经审核、已转为轮廓的‘北京市’字形 SVG path"
}
```

- `id` 只能来自内置 34 项清单。
- `approvedLabel` 必须等于内置法定全称；例如 `台湾省`、`香港特别行政区`、`澳门特别行政区`，不得改写为国家或其他错误称谓。
- `approvedLabelPath` 必须由供方在获审图形中将最终注记转为 SVG 轮廓；Motioner 不使用系统字体重新排版法定行政区注记。
- 用户只能改变区域填色、数据值和出现顺序，不能改变以上字段。

## 5. `lockedArtwork`

必须逐项提供以下 ID 的固定 SVG path：

```text
national-territory
mainland
taiwan-province
hong-kong-sar
macao-sar
south-china-sea-islands
diaoyu-island-and-affiliated-islands
approved-national-boundary
approved-provincial-boundaries
```

这些 path 在每一帧始终渲染，并使用双层高对比描边。它们不能成为编辑器字段，不能进入自由 Composer，也不能被用户图层遮挡、移动、缩放或裁切。

## 6. 交付前自查

1. 供方确认源 SVG、运行时区域 path、法定注记轮廓和审核样图内容完全一致。
2. 项目合规负责人核对凭证原件、公开 URL、审图号、授权地域和再分发/派生条款。
3. 执行 `pnpm china-map:validate -- --package=/absolute/path`。
4. 工具通过后人工打开源 SVG 与运行时 PNG，对台湾省、港澳、南海诸岛、钓鱼岛及其附属岛屿、国界、省界和注记逐项目视检查。
5. 只有完成以上步骤才允许执行带 `--install` 的显式安装。
