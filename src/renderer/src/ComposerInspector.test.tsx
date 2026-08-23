import {renderToStaticMarkup} from "react-dom/server";
import {describe, expect, it, vi} from "vitest";
import {INSTALLED_CHINA_MAP_ARTWORK} from "../../../packages/china-map-data/src";
import {createComposerNode} from "../../composer/registry";
import {getTemplateManifest} from "../../templates/catalog";
import {
  ComposerInspector,
  getComposerMapTemplateSnapshot,
  updateComposerTemplateSnapshotProp,
} from "./ComposerInspector";

const createBeijingMapNode = () => {
  const manifest = getTemplateManifest("china-province-map-cn-beijing");
  const node = createComposerNode("template", "map-node", 150, 0);
  node.name = manifest.name;
  node.props = {
    templateId: manifest.id,
    templateProps: structuredClone(manifest.defaultProps),
  };
  return node;
};

describe.skipIf(!INSTALLED_CHINA_MAP_ARTWORK)("ComposerInspector map template snapshots", () => {
  it("renders the map content and style controls from the template manifest", () => {
    const node = createBeijingMapNode();
    const markup = renderToStaticMarkup(
      <ComposerInspector
        node={node}
        assets={[]}
        projectDurationInFrames={150}
        view="basic"
        onViewChange={vi.fn()}
        onChange={vi.fn()}
        onPickMedia={vi.fn()}
      />,
    );

    expect(markup).toContain("显示行政区名称");
    expect(markup).toContain(">样式<");
    expect(markup).toContain("地图快照");
    expect(markup).not.toContain("省级单独模块");
    expect(getComposerMapTemplateSnapshot(node)?.manifest.fields.map((field) => field.label)).toEqual(expect.arrayContaining([
      "默认填色",
      "边界色",
      "注记色",
      "强调色",
    ]));
  });

  it("updates allowed fields inside templateProps without changing the immutable template id", () => {
    const node = createBeijingMapNode();
    const updated = updateComposerTemplateSnapshotProp(node, "showLabels", false);

    expect(getComposerMapTemplateSnapshot(updated)?.props.showLabels).toBe(false);
    expect(updated.props.templateId).toBe(node.props.templateId);
    expect((node.props.templateProps as Record<string, unknown>).showLabels).toBe(true);
  });
});
