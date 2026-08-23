import {describe, expect, it} from "vitest";
import {CHINA_PROVINCE_LEVEL_REGIONS} from "../../../packages/china-map-data/src";
import {
  CHINA_MAP_BUSINESS_REGION_GROUPS,
  CHINA_MAP_VIEW_MODES,
  getChinaMapActiveRegionIds,
  getChinaMapScopeDescription,
} from "./view-modes";

describe("China map view modes", () => {
  it("exposes the requested nine modes", () => {
    expect(CHINA_MAP_VIEW_MODES.map((mode) => mode.value)).toEqual([
      "existing",
      "top-down-full",
      "province-module",
      "region-northeast",
      "region-north",
      "region-central",
      "region-southeast",
      "region-southwest",
      "region-northwest",
    ]);
  });

  it("partitions all 34 province-level units into six business groups", () => {
    const grouped = Object.values(CHINA_MAP_BUSINESS_REGION_GROUPS).flat();
    expect(grouped).toHaveLength(34);
    expect(new Set(grouped)).toEqual(new Set(CHINA_PROVINCE_LEVEL_REGIONS.map((region) => region.id)));
  });

  it("keeps province modules aligned to one official full-map coordinate system", () => {
    for (const region of CHINA_PROVINCE_LEVEL_REGIONS) {
      expect(getChinaMapActiveRegionIds("province-module", region.id)).toEqual([region.id]);
      expect(getChinaMapScopeDescription("province-module", region.id)).toContain("与全图共用坐标");
    }
  });
});
