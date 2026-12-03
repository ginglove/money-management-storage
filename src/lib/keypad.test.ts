import { describe, expect, it } from "vitest";
import { applyKey, formatTyped, parseTyped } from "./keypad";

describe("keypad", () => {
  it("builds whole numbers without leading zeros", () => {
    let text = "";
    text = applyKey(text, "0", 0);
    expect(text).toBe("0");
    text = applyKey(text, "5", 0);
    expect(text).toBe("5");
    text = applyKey(text, "0", 0);
    expect(text).toBe("50");
  });

  it("adds triple zeros for quick VND entry", () => {
    expect(applyKey("150", "000", 0)).toBe("150000");
  });

  it("allows one dot and respects the currency's decimals", () => {
    expect(applyKey("", ".", 2)).toBe("0.");
    expect(applyKey("12.", ".", 2)).toBe("12.");
    expect(applyKey("12.5", "4", 2)).toBe("12.54");
    expect(applyKey("12.54", "9", 2)).toBe("12.54");
    expect(applyKey("12", ".", 0)).toBe("12");
  });

  it("deletes the last character and never goes below empty", () => {
    expect(applyKey("120", "back", 0)).toBe("12");
    expect(applyKey("", "back", 0)).toBe("");
  });

  it("stops at the integer digit limit", () => {
    const max = "9".repeat(12);
    expect(applyKey(max, "1", 0)).toBe(max);
  });

  it("parses typed text to a positive number", () => {
    expect(parseTyped("150000")).toBe(150000);
    expect(parseTyped("12.5")).toBe(12.5);
    expect(parseTyped("")).toBeNull();
    expect(parseTyped("0")).toBeNull();
    expect(parseTyped(".")).toBeNull();
  });

  it("formats typed text for display", () => {
    expect(formatTyped("1250000", "vi-VN")).toBe("1.250.000");
    expect(formatTyped("1250.", "en-US")).toBe("1,250.");
    expect(formatTyped("", "en-US")).toBe("0");
  });
});
