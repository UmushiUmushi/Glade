// Which keyboard the page has: ⌘ in Ctrl's place on a Mac and an iPad, read from the browser's
// platform (the newer `userAgentData` first), and Ctrl everywhere else.

import { describe, expect, it } from "vitest";
import { onMac } from "../src/platform/keyboard";

describe("onMac", () => {
  it("is true on a Mac and an iPad", () => {
    expect(onMac({ platform: "MacIntel" })).toBe(true);
    expect(onMac({ platform: "iPad" })).toBe(true);
    expect(onMac({ platform: "", userAgentData: { platform: "macOS" } })).toBe(true);
  });

  it("is false elsewhere, and where the browser says nothing", () => {
    expect(onMac({ platform: "Win32" })).toBe(false);
    expect(onMac({ platform: "Linux x86_64", userAgentData: { platform: "Linux" } })).toBe(false);
    expect(onMac({ platform: "" })).toBe(false);
  });

  it("goes by userAgentData before the older platform", () => {
    expect(onMac({ platform: "MacIntel", userAgentData: { platform: "Windows" } })).toBe(false);
  });
});
