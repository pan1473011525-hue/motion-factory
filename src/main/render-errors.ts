// 渲染错误分类：用于决定导出失败后是否自动重试。
// RenderUserError 表示「用户可修复 / 输出校验 / 运行环境」类错误——
// 重试不会改变结果，应直接反馈给用户而不是重试。
// 与之相对，浏览器 / compositor 崩溃等瞬时故障才值得重试一次。
export class RenderUserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RenderUserError";
  }
}

export const isRenderUserError = (error: unknown): boolean =>
  error instanceof RenderUserError;
