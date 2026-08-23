import {describe, expect, it} from "vitest";
import {createDefaultProject} from "../../shared/default-project";
import {chinaProvinceMapManifest} from "../../templates/china-province-map/manifest";
import {getChinaMapComplianceSummary} from "./ChinaMapCompliancePanel";

const makeChinaMapProject = () => {
  const project = createDefaultProject("8206402d-2a94-4d44-9600-e09dcc2b4f3c", "2026-08-13T12:00:00+08:00");
  project.template = {id: chinaProvinceMapManifest.id, version: chinaProvinceMapManifest.version};
  project.props = structuredClone(chinaProvinceMapManifest.defaultProps);
  return project;
};

describe("China map compliance summary", () => {
  it("shows a production-asset fingerprint that changes with output content", () => {
    const project = makeChinaMapProject();
    const before = getChinaMapComplianceSummary(project, null);
    expect(before).toMatchObject({
      status: "production-asset",
      permittedUseTerritory: "授权数据未安装",
      baseMapApprovalNumber: "授权数据未安装",
      viewDescription: "现有视图（兼容）",
      activeRegionCount: 34,
    });
    expect(before?.currentContentFingerprint).toMatch(/^[a-f0-9]{64}$/u);

    project.props = {...project.props, title: "修改后的标题"};
    const after = getChinaMapComplianceSummary(project, null);
    expect(after?.currentContentFingerprint).not.toBe(before?.currentContentFingerprint);
  });

  it("describes the final-film legal review workflow without an export approval state", () => {
    const project = makeChinaMapProject();
    expect(getChinaMapComplianceSummary(project, null)).toMatchObject({
      status: "production-asset",
      statusLabel: "受控底图 · 可正常出片",
      baseMapApprovalNumber: "授权数据未安装",
      developmentOnly: false,
    });
  });
});
