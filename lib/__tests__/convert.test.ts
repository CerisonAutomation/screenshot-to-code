// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { cssToReactStyle, htmlToReactTsx } from "../convert";

describe("cssToReactStyle", () => {
  it("converts CSS declarations to a JSX style object", () => {
    const result = cssToReactStyle(
      "background-color: #fff; font-size: 14px; -webkit-font-smoothing: antialiased; --brand: #e4552b;",
    );
    expect(result).toBe(
      '{{ backgroundColor: "#fff", fontSize: "14px", WebkitFontSmoothing: "antialiased", "--brand": "#e4552b" }}',
    );
  });

  it("drops dangerous values and empty declarations", () => {
    expect(cssToReactStyle("color: red; background: url(javascript:alert(1));")).toBe(
      '{{ color: "red" }}',
    );
    expect(cssToReactStyle(" ; ; ")).toBeNull();
  });
});

describe("htmlToReactTsx", () => {
  it("builds a complete component with className and JSX attributes", () => {
    const html = `<!DOCTYPE html><html><body class="bg-stone-50 text-stone-900">
      <main class="mx-auto max-w-3xl p-8">
        <h1 class="font-serif text-4xl">Hello {world}</h1>
        <img src="/hero.png" alt="Hero">
        <button class="rounded bg-black px-4 py-2 text-white" disabled onclick="doThing()">Get started</button>
      </main>
    </body></html>`;

    const tsx = htmlToReactTsx(html);

    expect(tsx).toContain("export default function GeneratedUI()");
    expect(tsx).toContain('className="min-h-screen bg-stone-50 text-stone-900"');
    expect(tsx).toContain('<main className="mx-auto max-w-3xl p-8">');
    expect(tsx).toContain("<h1 className=\"font-serif text-4xl\">Hello {'{'}world{'}'}</h1>");
    expect(tsx).toContain('<img src="/hero.png" alt="Hero" />');
    expect(tsx).toContain("<button");
    expect(tsx).toContain("disabled");
    expect(tsx).not.toContain("onclick");
    expect(tsx).not.toContain("doThing");
    expect(tsx).not.toMatch(/\sclass=/);
    expect(tsx.trimEnd().endsWith("}")).toBe(true);
  });

  it("converts style strings, labels, tables and boolean attributes", () => {
    const html = `<body>
      <form class="space-y-4">
        <label for="email" class="block text-sm">Email</label>
        <input id="email" type="email" required autofocus style="border-color: #ddd; padding: 8px 12px;">
        <select><option value="a" selected>A</option></select>
        <textarea readonly rows="3">Terms & Conditions</textarea>
        <table><tr><td colspan="2" style="text-align: center">Total</td></tr></table>
      </form>
    </body>`;

    const tsx = htmlToReactTsx(html);

    expect(tsx).toContain('<label htmlFor="email" className="block text-sm">Email</label>');
    expect(tsx).toContain('type="email"');
    expect(tsx).toContain("required");
    expect(tsx).toContain("autoFocus");
    expect(tsx).toContain(
      'style={{ borderColor: "#ddd", padding: "8px 12px" }}',
    );
    expect(tsx).toContain("<option value=\"a\" selected>A</option>");
    expect(tsx).toContain("<textarea readOnly rows=\"3\">Terms &amp; Conditions</textarea>");
    expect(tsx).toContain('<td colSpan="2" style={{ textAlign: "center" }}>Total</td>');
  });

  it("keeps inline SVG markup valid JSX", () => {
    const html = `<body><div class="flex items-center gap-2">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" class="h-5 w-5">
        <path d="M12 2L2 22h20L12 2Z" stroke-width="2" stroke-linecap="round" fill-rule="evenodd"></path>
        <use xlink:href="#icon"></use>
      </svg>
      <span class="font-medium">Aster</span>
    </div></body>`;

    const tsx = htmlToReactTsx(html);

    expect(tsx).toContain('viewBox="0 0 24 24"');
    expect(tsx).toContain('strokeWidth="2"');
    expect(tsx).toContain('strokeLinecap="round"');
    expect(tsx).toContain('fillRule="evenodd"');
    expect(tsx).toContain('<path d="M12 2L2 22h20L12 2Z" strokeWidth="2" strokeLinecap="round" fillRule="evenodd" />');
    expect(tsx).toContain('xlinkHref="#icon"');
    expect(tsx).toContain('<span className="font-medium">Aster</span>');
  });

  it("keeps inline text together inside block elements", () => {
    const html = `<body><p class="text-sm">Read the <a href="#" class="underline">full story</a> today.</p></body>`;
    const tsx = htmlToReactTsx(html);
    expect(tsx).toContain(
      '<p className="text-sm">Read the <a href="#" className="underline">full story</a> today.</p>',
    );
  });

  it("escapes attribute values that contain quotes", () => {
    const html = `<body><div title='Say "hello" & wave' class="p-2">Hi</div></body>`;
    const tsx = htmlToReactTsx(html);
    expect(tsx).toContain('title="Say &quot;hello&quot; &amp; wave"');
  });
});
