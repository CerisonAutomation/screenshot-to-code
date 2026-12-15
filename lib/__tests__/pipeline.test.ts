// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { OutputError, finalizeGeneratedOutput } from "../pipeline";

const RAW = `\`\`\`html
<!DOCTYPE html>
<html><head><script>alert(1)</script></head>
<body class="bg-white"><main class="p-6"><h1 class="text-2xl">Pricing</h1><button class="rounded bg-black px-4 py-2 text-white">Start</button></main></body></html>
\`\`\``;

describe("finalizeGeneratedOutput", () => {
  it("sanitizes HTML and builds React code from the same markup", () => {
    const output = finalizeGeneratedOutput(RAW, {
      backend: "webgpu",
      durationMs: 4200,
      tokens: 180,
      truncated: false,
    });

    expect(output.html).toContain("Pricing");
    expect(output.html).not.toContain("alert(1)");
    expect(output.html).toContain("cdn.jsdelivr.net/npm/@tailwindcss/browser");
    expect(output.reactCode).toContain("export default function GeneratedUI()");
    expect(output.reactCode).toContain('className="rounded bg-black px-4 py-2 text-white"');
    expect(output.backend).toBe("webgpu");
    expect(output.model).toContain("LFM2.5-VL-450M");
    expect(output.tokens).toBe(180);
    expect(output.truncated).toBe(false);
  });

  it("throws a clear error for non-HTML output", () => {
    expect(() =>
      finalizeGeneratedOutput("Sorry, I can only describe the image.", {
        backend: "wasm",
        durationMs: 10,
        tokens: 8,
        truncated: false,
      }),
    ).toThrow(OutputError);
  });

  it("allows a custom model label for remote generation", () => {
    const output = finalizeGeneratedOutput(RAW, {
      backend: "remote",
      model: "vision-model-x",
      durationMs: 800,
      tokens: 150,
      truncated: true,
    });
    expect(output.model).toBe("vision-model-x");
    expect(output.truncated).toBe(true);
  });
});
