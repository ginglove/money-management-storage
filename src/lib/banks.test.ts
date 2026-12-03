import { describe, expect, it } from "vitest";
import { findBank } from "./banks";

describe("findBank", () => {
  it.each([
    ["Vietcombank", "vietcombank"],
    ["VCB Savings", "vietcombank"],
    ["techcombank salary", "techcombank"],
    ["Sacombank", "sacombank"],
    ["TPBank", "tpbank"],
    ["VPBank", "vpbank"],
    ["MB Bank", "mbbank"],
    ["MoMo wallet", "momo"],
    ["ZaloPay", "zalopay"],
    ["MSB", "msb"],
    ["Maritime Bank card", "msb"],
    ["ABBank", "abbank"],
    ["AB Bank savings", "abbank"],
  ])("resolves %s to %s", (name, id) => {
    expect(findBank(name)?.id).toBe(id);
  });

  it.each(["Cash wallet", "Visa Platinum", "Savings", "Ocean", "Mobile money"])("returns null for %s", (name) => {
    expect(findBank(name)).toBeNull();
  });

  it("does not confuse VPBank with TPBank or Sacombank", () => {
    expect(findBank("VPBank")?.id).not.toBe("tpbank");
    expect(findBank("Sacombank")?.id).not.toBe("acb");
  });
});
