import {describe, expect, it} from "vitest";
import {renderToString} from "react-dom/server";
import type {MediaInspectorField} from "../../../packages/template-sdk/src";
import {
  buildMediaSortPatch,
  createMediaSortItems,
  FieldControl,
  reorderMediaItems,
} from "./Inspector";

const mediaFields: MediaInspectorField[] = [1, 2, 3].map((slot) => ({
  key: `image${slot}`,
  label: `图片 ${slot}`,
  section: "data",
  control: "media",
  accept: ["image"],
}));

describe("素材焦点与极简排序", () => {
  it("排序素材时保留素材取景，并将空槽位放到队列末尾", () => {
    const first = {assetId: "asset-a", fit: "cover", focalX: 30, focalY: 40, scale: 1.2};
    const third = {assetId: "asset-b", fit: "contain", focalX: 70, focalY: 60, scale: 0.9};
    const props = {image1: first, image2: {assetId: ""}, image3: third};
    const items = createMediaSortItems(mediaFields, props);

    expect(items.map((item) => item.sourceSlot)).toEqual([1, 3]);
    const reordered = reorderMediaItems(items, 1, 0);
    expect(items.map((item) => item.sourceSlot)).toEqual([1, 3]);
    expect(reordered.map((item) => item.sourceSlot)).toEqual([3, 1]);

    const patch = buildMediaSortPatch(mediaFields, props, reordered);
    expect(patch.image1).toEqual(third);
    expect(patch.image2).toEqual(first);
    expect(patch.image3).toMatchObject({assetId: ""});
  });

  it("预览素材禁止原生拖拽，只暴露替换、排序和删除按钮", () => {
    const field = {...mediaFields[0], viewControls: false};
    const html = renderToString(
      <FieldControl
        field={field}
        value={{assetId: "asset-a", fit: "cover", focalX: 50, focalY: 50, scale: 1}}
        assets={[{id: "asset-a", kind: "image", path: "/tmp/photo.jpg", thumbnailPath: "/tmp/thumb.jpg"}]}
        onChange={() => {}}
        onPickMedia={async () => {}}
        onRequestMediaSort={() => {}}
      />,
    );

    expect(html).toContain("draggable=\"false\"");
    expect(html).toContain("替换素材");
    expect(html).toContain("排序");
    expect(html).toContain("删除");
    expect(html).not.toContain("清除");
  });
});
