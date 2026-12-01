import { describe, expect, it } from "vitest";
import { grnResultDocuments } from "./grnPostResult";

describe("GRN response documents", () => {
  it("shows repeated material document 5000001687 only once", () => {
    const doc = { GateId: "2008260011", MaterialDoc: "5000001687", MaterialDocYear: "2026", ServiceEntrySheet: "" };
    expect(grnResultDocuments({ value: [doc, { ...doc }] })).toEqual([doc]);
  });
  it("retains distinct documents and service entry sheets", () => {
    const docs = [{ GateId: "2008260011", MaterialDoc: "5000001687", MaterialDocYear: "2026" }, { GateId: "2008260011", MaterialDoc: "5000001688", MaterialDocYear: "2026", ServiceEntrySheet: "100" }];
    expect(grnResultDocuments({ value: docs })).toEqual(docs);
  });
});