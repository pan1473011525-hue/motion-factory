import {join} from "node:path";
import {
  installValidatedChinaMapDataset,
  validateChinaMapDatasetPackage,
} from "../packages/china-map-data/src/node";

const packageArgument = process.argv.slice(2).find((argument) => argument.startsWith("--package="));
if (!packageArgument) {
  throw new Error("用法：pnpm china-map:validate -- --package=/absolute/path/to/authorized-dataset-package");
}

const inputDirectory = packageArgument.slice("--package=".length);
const result = await validateChinaMapDatasetPackage(inputDirectory);
const install = process.argv.slice(2).includes("--install");
if (install) {
  await installValidatedChinaMapDataset(
    result,
    join(process.cwd(), "packages", "china-map-data", "authorized", "dataset.json"),
  );
}
process.stdout.write(`${JSON.stringify({
  status: install ? "validated-and-installed" : "validated",
  datasetId: result.artwork.manifest.datasetId,
  source: result.artwork.manifest.source,
  regionCount: result.artwork.regions.length,
  lockedElementCount: result.artwork.lockedArtwork.length,
  artworkSha256: result.artwork.manifest.geometry.artworkSha256,
  verifiedFiles: result.verifiedFiles,
}, null, 2)}\n`);
