import { TAILWIND_BROWSER_CDN, TAILWIND_BROWSER_LOCAL_PATH } from "./constants";

const STRUCTURE_OPEN_RE =
  /<(?:body|main|header|footer|section|article|aside|nav|div|form|table|h1|h2|ul|ol|p|button|a)(?:\s[^>]*)?>/i;

const DANGEROUS_TAGS = ["script", "iframe", "object", "embed", "base", "noscript"] as const;

function stripLeadingProse(text: string): string {
  const doctype = /<!doctype\s+html[^>]*>/i.exec(text);
  const html = /<html(?:\s[^>]*)?>/i.exec(text);
  const structure = STRUCTURE_OPEN_RE.exec(text);

  const candidates: number[] = [];
  if (doctype) candidates.push(doctype.index);
  if (html) candidates.push(html.index);
  if (structure) candidates.push(structure.index);
  if (candidates.length === 0) return text;
  return text.slice(Math.min(...candidates));
}

function trimTrailingProse(text: string): string {
  const lower = text.toLowerCase();
  const htmlClose = lower.lastIndexOf("</html>");
  if (htmlClose !== -1) return text.slice(0, htmlClose + "</html>".length).trim();
  const bodyClose = lower.lastIndexOf("</body>");
  if (bodyClose !== -1) {
    return `${text.slice(0, bodyClose + "</body>".length).trim()}\n</html>`;
  }
  if (/<html(?:\s|>)/i.test(text)) {
    return `${text.trim()}\n</body>\n</html>`;
  }
  if (/<body(?:\s|>)/i.test(text)) {
    return `${text.trim()}\n</body>\n</html>`;
  }
  return text.trim();
}

function trimBrokenTail(text: string): string {
  let out = text;

  // Drop an unclosed <style> or <script> block at the end of a truncated response.
  for (const tag of ["style", "script"]) {
    const open = out.toLowerCase().lastIndexOf(`<${tag}`);
    if (open !== -1) {
      const close = out.toLowerCase().indexOf(`</${tag}>`, open);
      if (close === -1) out = out.slice(0, open).trimEnd();
    }
  }

  // Drop a partial final tag, e.g. "<div cla" or "</sec".
  const lastLt = out.lastIndexOf("<");
  const lastGt = out.lastIndexOf(">");
  if (lastLt > lastGt && /^<\/?[a-z!/]/i.test(out.slice(lastLt, lastLt + 12))) {
    out = out.slice(0, lastLt).trimEnd();
  }
  return out;
}

function stripFences(text: string): string {
  let out = text.trim();
  const open = /```[a-zA-Z0-9_-]*[ \t]*\n?/.exec(out);
  if (open) {
    out = out.slice(open.index + open[0].length);
    const close = out.lastIndexOf("```");
    if (close !== -1) out = out.slice(0, close);
    out = out.trim();
  }
  // Remove stray closing fences on the last line.
  out = out.replace(/\n?```\s*$/g, "").trim();
  return out;
}

/**
 * Pulls an HTML document out of raw model text. Returns null when the model
 * did not produce recognizable markup.
 */
export function extractHtml(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;

  let text = stripFences(raw.replace(/\r\n?/g, "\n"));
  if (!text) return null;

  text = stripLeadingProse(text);
  if (!text) return null;

  // Remove Markdown fences that appeared inside a truncated response.
  text = text.replace(/^```[a-zA-Z0-9_-]*[ \t]*\n?/, "").trim();
  text = trimBrokenTail(text);
  text = trimTrailingProse(text);

  if (!text) return null;

  const hasHtmlTag = /<html(?:\s|>)/i.test(text);
  const hasDoctype = /^<!doctype\s+html/i.test(text);
  const hasStructure = STRUCTURE_OPEN_RE.test(text);
  if (!hasHtmlTag && !hasDoctype && !hasStructure) return null;

  if (!hasHtmlTag) {
    const body = text.replace(/^<!doctype\s+html[^>]*>/i, "").trim();
    if (!body) return null;
    text = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n</head>\n<body>\n${body}\n</body>\n</html>`;
  } else if (!hasDoctype) {
    const htmlIndex = text.search(/<html(?:\s|>)/i);
    text = `<!DOCTYPE html>\n${text.slice(htmlIndex)}`;
  }

  return text;
}

function stripStyleImports(styleText: string): string {
  return styleText
    .replace(/@import[^;]+;?/gi, "")
    .replace(/url\(\s*(['"]?)\s*javascript:[^)]*\)/gi, "none");
}

/**
 * Sanitizes model HTML and adds the Tailwind browser runtime used by both the
 * exported file and the sandboxed preview. Generated markup is untrusted.
 */
export function normalizeGeneratedHtml(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  for (const tag of DANGEROUS_TAGS) {
    doc.querySelectorAll(tag).forEach((node) => node.remove());
  }
  doc.querySelectorAll("meta[http-equiv]").forEach((node) => {
    if ((node.getAttribute("http-equiv") || "").toLowerCase() === "refresh") node.remove();
  });
  doc.querySelectorAll("link").forEach((node) => node.remove());

  const all = doc.querySelectorAll("*");
  all.forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      if (name.startsWith("on") || name === "srcdoc") {
        el.removeAttribute(attr.name);
        continue;
      }
      if ((name === "href" || name === "src" || name === "action" || name === "formaction") && /^javascript:/i.test(value)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "style" && /javascript:|expression\s*\(/i.test(value)) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName.toLowerCase() === "style") {
      el.textContent = stripStyleImports(el.textContent || "");
    }
  });

  const head = doc.head;
  if (!head.querySelector("meta[charset]")) {
    const charset = doc.createElement("meta");
    charset.setAttribute("charset", "utf-8");
    head.prepend(charset);
  }
  if (!head.querySelector('meta[name="viewport"]')) {
    const viewport = doc.createElement("meta");
    viewport.setAttribute("name", "viewport");
    viewport.setAttribute("content", "width=device-width, initial-scale=1");
    const charset = head.querySelector("meta[charset]");
    if (charset) charset.insertAdjacentElement("afterend", viewport);
    else head.prepend(viewport);
  }

  head.querySelectorAll("script").forEach((node) => node.remove());
  const runtime = doc.createElement("script");
  runtime.setAttribute("src", TAILWIND_BROWSER_CDN);
  head.appendChild(runtime);

  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

/**
 * Builds the iframe document: same markup, but Tailwind loads from our own
 * origin and a strict CSP blocks network calls and forms.
 */
export function buildPreviewDocument(normalizedHtml: string, assetBase: string): string {
  const base = assetBase.replace(/\/+$/, "");
  const localRuntime = `${base}${TAILWIND_BROWSER_LOCAL_PATH}`;
  let html = normalizedHtml;

  if (html.includes(TAILWIND_BROWSER_CDN)) {
    html = html.replaceAll(TAILWIND_BROWSER_CDN, localRuntime);
  } else if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, `<head$1>\n<script src="${localRuntime}"></script>`);
  } else {
    html = `<!DOCTYPE html><html><head><script src="${localRuntime}"></script></head><body>${html}</body></html>`;
  }

  let origin = base;
  try {
    origin = new URL(base).origin;
  } catch {
    origin = base;
  }

  const csp = [
    "default-src 'none'",
    "img-src data: blob: https:",
    "style-src 'unsafe-inline' https:",
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' ${origin}`,
    "font-src data: https:",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "frame-src 'none'",
  ].join("; ");

  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
  html = html.replace(/<head([^>]*)>/i, `<head$1>\n${meta}`);
  return html;
}

export function summarizeHtml(html: string): { lines: number; bytes: number } {
  return {
    lines: html ? html.split("\n").length : 0,
    bytes: new TextEncoder().encode(html).length,
  };
}
