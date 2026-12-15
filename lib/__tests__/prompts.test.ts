import { describe, expect, it } from "vitest";
import { buildEditSummary, buildLocalPrompt, buildRemoteUserPrompt, truncateForPrompt } from "../prompts";

describe("prompt builders", () => {
  it("asks for one raw HTML + Tailwind document", () => {
    const prompt = buildLocalPrompt();
    expect(prompt).toContain("Output ONLY raw HTML");
    expect(prompt).toContain("Tailwind CSS");
    expect(prompt).toContain("Do not use JavaScript");
    expect(prompt).toContain("viewport");
  });

  it("builds an edit prompt with the instruction and current markup", () => {
    const prompt = buildLocalPrompt({
      instruction: "Make the button bigger and use a dark theme.",
      previousHtml: "<!DOCTYPE html><html><body><button>Buy</button></body></html>",
    });
    expect(prompt).toContain("Make the button bigger and use a dark theme.");
    expect(prompt).toContain("<button>Buy</button>");
    expect(prompt).toContain("complete updated HTML document");
    expect(prompt).not.toContain("Recreate the UI in this screenshot");
  });

  it("falls back to the create prompt when no previous HTML exists", () => {
    expect(buildLocalPrompt({ instruction: "make it blue" })).toContain("Recreate the UI in this screenshot");
  });

  it("truncates very long markup for the context window", () => {
    const long = `<div>${"a".repeat(50)}</div>`.repeat(20);
    const truncated = truncateForPrompt(long, 200);
    expect(truncated.length).toBeLessThan(280);
    expect(truncated).toContain("truncated");
  });

  it("uses the same text for remote providers", () => {
    expect(buildRemoteUserPrompt({ instruction: "x", previousHtml: "<p>x</p>" })).toBe(
      buildLocalPrompt({ instruction: "x", previousHtml: "<p>x</p>" }),
    );
  });
});

describe("buildEditSummary", () => {
  it("collapses whitespace and truncates long instructions", () => {
    expect(buildEditSummary("  make   the button\nbigger  ")).toBe("make the button bigger");
    const summary = buildEditSummary("a".repeat(100), 20);
    expect(summary.length).toBeLessThanOrEqual(20);
    expect(summary.endsWith("…")).toBe(true);
  });
});
