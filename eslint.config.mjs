import { config } from "@remotion/eslint-config-flat";

const nodeGlobals = Object.fromEntries([
  "AbortController",
  "Buffer",
  "URL",
  "clearInterval",
  "clearTimeout",
  "console",
  "fetch",
  "process",
  "setInterval",
  "setTimeout",
].map((name) => [name, "readonly"]));

export default [
  ...config,
  {
    files: ["scripts/**/*.{js,mjs,cjs,ts,mts}"],
    languageOptions: {globals: nodeGlobals},
  },
  {
    files: ["scripts/**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: {
        ...nodeGlobals,
        __dirname: "readonly",
        module: "readonly",
        require: "readonly",
      },
    },
    rules: {"@typescript-eslint/no-require-imports": "off"},
  },
];
