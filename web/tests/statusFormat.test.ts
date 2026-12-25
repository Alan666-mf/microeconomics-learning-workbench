import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatCompactNumber,
  formatRate,
  formatUptime
} from "../src/utils/statusFormat";

describe("status formatters", () => {
  it("formats byte and network values", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatRate(2 * 1024 * 1024)).toBe("2.0 MB/s");
  });

  it("formats uptime and compact values", () => {
    expect(formatUptime(90)).toBe("1 分钟");
    expect(formatUptime(3_900)).toBe("1 小时 5 分");
    expect(formatUptime(93_600)).toBe("1 天 2 小时");
    expect(formatCompactNumber(12_500)).toContain("万");
  });
});
