export type ReleaseTarget = {
  platform: "darwin" | "win32";
  arch: "arm64" | "x64";
};

export type ReleasePreflightInput = ReleaseTarget & {
  branch: string;
  commit: string;
  gitStatus: string;
  developmentBuildFlagPresent: boolean;
  developmentDataset: unknown;
  authorizedDataset: unknown;
  authorizedPackageConfigured: boolean;
};

export type ReleaseMapMode = "disabled" | "authorized";

export const assertFormalReleaseSource = (input: ReleasePreflightInput): ReleaseMapMode => {
  const supportedTarget = (input.platform === "darwin" && input.arch === "arm64")
    || (input.platform === "win32" && input.arch === "x64");
  if (!supportedTarget) {
    throw new Error(`Motioner 正式发布不支持目标 ${input.platform}-${input.arch}`);
  }
  if (input.branch !== "main") {
    throw new Error(`正式安装包只能从 main 分支构建；当前分支为 ${input.branch || "(detached HEAD)"}`);
  }
  if (!/^[a-f0-9]{40}$/u.test(input.commit)) {
    throw new Error("正式发布 Git commit 无效");
  }
  if (input.gitStatus.trim() !== "") {
    throw new Error("正式安装包要求工作区完全干净（包括已跟踪和未跟踪文件）");
  }
  if (input.developmentBuildFlagPresent) {
    throw new Error("正式安装包环境禁止设置 MOTIONER_CHINA_MAP_DEVELOPMENT_BUILD");
  }
  if (input.developmentDataset !== null) {
    throw new Error("正式安装包禁止携带中国地图开发候选数据");
  }
  if (input.authorizedDataset !== null && !input.authorizedPackageConfigured) {
    throw new Error("正式安装包包含授权中国地图时，必须配置 MOTIONER_CHINA_MAP_AUTHORIZED_PACKAGE");
  }
  return input.authorizedDataset === null ? "disabled" : "authorized";
};
