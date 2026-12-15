// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatDuration,
  formatEta,
  relativeTime,
  slugify,
  titleFromFileName,
} from "../utils";
import {
  fitDimensions,
  validateImageFile,
} from "../image";
import { MAX_UPLOAD_BYTES } from "../constants";

describe("formatting helpers", () => {
  it("formats decimal bytes", () => {
    expect(formatBytes(0)).toBe("0 MB");
    expect(formatBytes(1_500_000)).toBe("2 MB");
    expect(formatBytes(523_000_000)).toBe("523 MB");
    expect(formatBytes(1_250_000_000)).toBe("1.25 GB");
    expect(formatBytes(900)).toBe("900 B");
  });

  it("formats durations and ETAs", () => {
    expect(formatDuration(450)).toBe("450 ms");
    expect(formatDuration(4200)).toBe("4.2s");
    expect(formatDuration(12_400)).toBe("12s");
    expect(formatDuration(72_000)).toBe("1m 12s");
    expect(formatEta(0)).toBe("");
    expect(formatEta(42)).toBe("42s left");
    expect(formatEta(125)).toBe("2m 5s left");
  });

  it("formats relative times", () => {
    const now = 1_800_000_000_000;
    expect(relativeTime(now - 20_000, now)).toBe("just now");
    expect(relativeTime(now - 5 * 60_000, now)).toBe("5m ago");
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe("2h ago");
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe("3d ago");
  });

  it("builds file names and slugs", () => {
    expect(titleFromFileName("aster-coffee_hero.png")).toBe("Aster Coffee Hero");
    expect(titleFromFileName("")).toBe("Untitled capture");
    expect(slugify("My Hero (1).PNG")).toBe("my-hero-1");
    expect(slugify("///")).toBe("screenshot");
  });
});

describe("image helpers", () => {
  it("fits dimensions without upscaling", () => {
    expect(fitDimensions(800, 600, 1400)).toEqual({ width: 800, height: 600 });
    expect(fitDimensions(2800, 1400, 1400)).toEqual({ width: 1400, height: 700 });
    expect(fitDimensions(1000, 3000, 1200)).toEqual({ width: 400, height: 1200 });
    expect(fitDimensions(0, 100, 1200)).toEqual({ width: 0, height: 0 });
  });

  it("validates image type and size", () => {
    expect(validateImageFile({ type: "image/png", size: 1024, name: "a.png" })).toBeNull();
    expect(validateImageFile({ type: "image/jpeg", size: 1024, name: "a.jpg" })).toBeNull();
    expect(validateImageFile({ type: "image/webp", size: 1024, name: "a.webp" })).toBeNull();
    expect(validateImageFile({ type: "image/svg+xml", size: 1024, name: "a.svg" })).toContain("PNG");
    expect(validateImageFile({ type: "image/png", size: 0, name: "a.png" })).toContain("empty");
    expect(
      validateImageFile({ type: "image/png", size: MAX_UPLOAD_BYTES + 1, name: "a.png" }),
    ).toContain("15 MB");
  });
});
