import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";

const target = resolve("packages/china-map-data/development/dataset.json");
await writeFile(target, "null\n", "utf8");
process.stdout.write(`已清除本地中国地图开发候选数据：${target}\n`);
