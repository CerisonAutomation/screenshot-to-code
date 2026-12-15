// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  buildPreviewDocument,
  extractHtml,
  normalizeGeneratedHtml,
  summarizeHtml,
} from "../extract";
import { TAILWIND_BROWSER_CDN, TAILWIND_BROWSER_LOCAL_PATH } from "../constants";

const DOC = `<!DOCTYPE html>
<html lang="en">
<head><title>Test</title></head>
<body><main class="p-8"><h1 class="text-4xl">Hello</h1></main></body>
</html>`;

describe("extractHtml", () => {
  it("extracts a raw HTML document", () => {
    const html = extractHtml(DOC);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('<h1 class="text-4xl">Hello</h1>');
    expect(html?.trimEnd().endsWith("</html>")).toBe(true);
  });

  it("unwraps markdown fences and surrounding prose", () => {
    const raw = `Sure, here is the page:\n\n\`\`\`html\n${DOC}\n\`\`\`\n\nLet me know if you want changes.`;
    const html = extractHtml(raw);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Hello");
    expect(html).not.toContain("```");
    expect(html).not.toContain("Let me know");
  });

  it("handles an unclosed fence from a truncated response", () => {
    const raw = "```html\n<!DOCTYPE html><html><body><section><h2>Title</h2><p>Copy";
    const html = extractHtml(raw);
    expect(html).toContain("<section>");
    expect(html).toContain("<h2>Title</h2>");
    expect(html).not.toContain("```");
  });

  it("wraps an HTML fragment into a document", () => {
    const html = extractHtml('<div class="p-4"><button>Save</button></div>');
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('<div class="p-4"><button>Save</button></div>');
    expect(html?.endsWith("</html>")).toBe(true);
  });

  it("removes a partial trailing tag", () => {
    const html = extractHtml("<html><body><h1>Hello</h1><div cla");
    expect(html).toContain("<h1>Hello</h1>");
    expect(html).not.toContain("<div cla");
    expect(html?.endsWith("</html>")).toBe(true);
  });

  it("returns null for prose without markup", () => {
    expect(extractHtml("I cannot see a screenshot to convert.")).toBeNull();
    expect(extractHtml("")).toBeNull();
    expect(extractHtml("   ")).toBeNull();
  });
});

describe("normalizeGeneratedHtml", () => {
  it("sanitizes scripts, event handlers and javascript URLs", () => {
    const dirty = `<!DOCTYPE html><html><head>
      <script>alert("x")</script>
      <link rel="stylesheet" href="https://evil.example/x.css">
      <meta http-equiv="refresh" content="0;url=https://evil.example">
    </head><body onload="steal()">
      <a href="javascript:alert(1)" onclick="steal()" class="underline">Link</a>
      <iframe src="https://evil.example"></iframe>
      <img src="x.png" onerror="steal()" alt="x">
      <style>@import url("https://evil.example/a.css"); .a { color: red; }</style>
    </body></html>`;
    const html = normalizeGeneratedHtml(dirty);
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("onload");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<link");
    expect(html).not.toContain("http-equiv=\"refresh\"");
    expect(html).not.toContain("@import");
    expect(html).toContain("color: red");
    expect(html).toContain('class="underline"');
  });

  it("adds charset, viewport and the Tailwind browser runtime once", () => {
    const html = normalizeGeneratedHtml("<html><body><div>Hi</div></body></html>");
    expect(html.match(/<meta charset="utf-8">/gi)?.length).toBe(1);
    expect(html).toMatch(/name="viewport"/);
    expect(html.split(TAILWIND_BROWSER_CDN).length - 1).toBe(1);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
  });

  it("does not duplicate the Tailwind runtime when normalizing twice", () => {
    const once = normalizeGeneratedHtml(DOC);
    const twice = normalizeGeneratedHtml(once);
    expect(twice.split(TAILWIND_BROWSER_CDN).length - 1).toBe(1);
  });
});

describe("buildPreviewDocument", () => {
  it("switches Tailwind to the local asset and adds a restrictive CSP", () => {
    const normalized = normalizeGeneratedHtml(DOC);
    const preview = buildPreviewDocument(normalized, "https://app.example/");
    expect(preview).toContain(`src="https://app.example${TAILWIND_BROWSER_LOCAL_PATH}"`);
    expect(preview).not.toContain(TAILWIND_BROWSER_CDN);
    expect(preview).toContain('http-equiv="Content-Security-Policy"');
    expect(preview).toContain("connect-src 'none'");
    expect(preview).toContain("form-action 'none'");
    expect(preview).toContain("script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://app.example");
    expect(preview).toContain("Hello");
  });

  it("injects the runtime when the normalized HTML has no Tailwind script", () => {
    const preview = buildPreviewDocument(
      "<!DOCTYPE html><html><head><title>x</title></head><body><p>Hi</p></body></html>",
      "http://localhost:3000",
    );
    expect(preview).toContain('src="http://localhost:3000/vendor/tailwindcss-browser.js"');
    expect(preview).toContain("<p>Hi</p>");
  });
});

describe("summarizeHtml", () => {
  it("counts lines and UTF-8 bytes", () => {
    const summary = summarizeHtml("<p>Hi</p>\n<p>✓</p>");
    expect(summary.lines).toBe(2);
    expect(summary.bytes).toBe(20);
  });
});
