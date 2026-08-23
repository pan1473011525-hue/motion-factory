import {renderToStaticMarkup} from "react-dom/server";
import {describe, expect, it, vi} from "vitest";
import {
  CHINA_PROVINCE_LEVEL_REGIONS,
  INSTALLED_CHINA_MAP_ARTWORK,
} from "../../../packages/china-map-data/src";
import {ComponentLibrary, composerMapTemplates} from "./ComponentLibrary";

describe("ComponentLibrary", () => {
  it("exposes the national and 34 province-level maps as a dedicated Composer category", () => {
    expect(composerMapTemplates).toHaveLength(INSTALLED_CHINA_MAP_ARTWORK
      ? CHINA_PROVINCE_LEVEL_REGIONS.length + 1
      : 0);
    expect(composerMapTemplates.every((manifest) => manifest.composerAllowed !== false)).toBe(true);
    const markup = renderToStaticMarkup(
      <ComponentLibrary onAdd={vi.fn()} onAddTemplate={vi.fn()} />,
    );
    expect(markup).toContain("组件分类");
    expect(markup).toContain(">地图<");
    if (INSTALLED_CHINA_MAP_ARTWORK) {
      expect(markup).toContain("中国省级行政区地图");
      expect(markup).toContain("北京市地图");
      expect(markup).toContain("澳门特别行政区地图");
      expect(markup).toContain("35 张地图");
    }
  });
});
