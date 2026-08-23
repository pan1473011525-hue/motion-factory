import {mkdir} from "node:fs/promises";
import {join, resolve} from "node:path";
import {renderStill, selectComposition} from "@remotion/renderer";

const root = resolve(".");
const outputRoot = join(root, "output", "china-map-schematic");
const serveUrl = join(root, "output", "china-map-schematic-bundle");
const browserExecutable = join(root, "vendor", "chrome-headless-shell", "chrome-headless-shell");
const configurations = [
  {id: "16x9", width: 960, height: 540},
  {id: "9x16", width: 540, height: 960},
  {id: "1x1", width: 720, height: 720},
];

await mkdir(outputRoot, {recursive: true});
const selected = await selectComposition({
  serveUrl,
  id: "ChinaMapSchematic",
  browserExecutable,
  chromiumOptions: {disableWebSecurity: true},
  logLevel: "warn",
});
for (const configuration of configurations) {
  const composition = {...selected, width: configuration.width, height: configuration.height};
  for (const frame of [0, 74]) {
    await renderStill({
      serveUrl,
      composition,
      frame,
      imageFormat: "png",
      output: join(outputRoot, `${configuration.id}-${String(frame).padStart(3, "0")}.png`),
      browserExecutable,
      chromiumOptions: {disableWebSecurity: true},
      overwrite: true,
      logLevel: "warn",
    });
  }
}
process.stdout.write("中国地图非地图矩形视觉夹具：3 个画幅 × 2 帧。\n");
