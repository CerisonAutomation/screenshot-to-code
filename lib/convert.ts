const SVG_NS = "http://www.w3.org/2000/svg";

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "dd",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);

const BOOLEAN_ATTRS = new Set([
  "allowfullscreen",
  "async",
  "autofocus",
  "autoplay",
  "checked",
  "controls",
  "default",
  "defer",
  "disabled",
  "formnovalidate",
  "hidden",
  "inert",
  "ismap",
  "itemscope",
  "loop",
  "multiple",
  "muted",
  "nomodule",
  "novalidate",
  "open",
  "playsinline",
  "readonly",
  "required",
  "reversed",
  "selected",
]);

const ATTR_RENAMES: Record<string, string> = {
  class: "className",
  for: "htmlFor",
  acceptcharset: "acceptCharset",
  accesskey: "accessKey",
  allowfullscreen: "allowFullScreen",
  autocomplete: "autoComplete",
  autofocus: "autoFocus",
  autoplay: "autoPlay",
  cellpadding: "cellPadding",
  cellspacing: "cellSpacing",
  charset: "charSet",
  colspan: "colSpan",
  contenteditable: "contentEditable",
  crossorigin: "crossOrigin",
  datetime: "dateTime",
  disableremoteplayback: "disableRemotePlayback",
  enctype: "encType",
  enterkeyhint: "enterKeyHint",
  formaction: "formAction",
  formenctype: "formEncType",
  formmethod: "formMethod",
  formnovalidate: "formNoValidate",
  formtarget: "formTarget",
  frameborder: "frameBorder",
  "http-equiv": "httpEquiv",
  inputmode: "inputMode",
  maxlength: "maxLength",
  minlength: "minLength",
  nomodule: "noModule",
  novalidate: "noValidate",
  playsinline: "playsInline",
  readonly: "readOnly",
  referrerpolicy: "referrerPolicy",
  rowspan: "rowSpan",
  spellcheck: "spellCheck",
  srcdoc: "srcDoc",
  srcset: "srcSet",
  tabindex: "tabIndex",
  usemap: "useMap",
  "xlink:actuate": "xlinkActuate",
  "xlink:arcrole": "xlinkArcrole",
  "xlink:href": "xlinkHref",
  "xlink:role": "xlinkRole",
  "xlink:show": "xlinkShow",
  "xlink:title": "xlinkTitle",
  "xlink:type": "xlinkType",
  "xml:base": "xmlBase",
  "xml:lang": "xmlLang",
  "xml:space": "xmlSpace",
  "xmlns:xlink": "xmlnsXlink",
  // SVG presentation attributes parsed lowercase in HTML documents.
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  patternunits: "patternUnits",
  patterncontentunits: "patternContentUnits",
  patterntransform: "patternTransform",
  clippathunits: "clipPathUnits",
  maskunits: "maskUnits",
  maskcontentunits: "maskContentUnits",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  refx: "refX",
  refy: "refY",
  spreadmethod: "spreadMethod",
  startoffset: "startOffset",
  textlength: "textLength",
  lengthadjust: "lengthAdjust",
  stddeviation: "stdDeviation",
  basefrequency: "baseFrequency",
  numoctaves: "numOctaves",
  stitchtiles: "stitchTiles",
  surfacescale: "surfaceScale",
  specularconstant: "specularConstant",
  specularexponent: "specularExponent",
  diffuseconstant: "diffuseConstant",
  tablevalues: "tableValues",
  calcmode: "calcMode",
  keytimes: "keyTimes",
  keysplines: "keySplines",
  keypoints: "keyPoints",
  repeatcount: "repeatCount",
  repeatdur: "repeatDur",
  attributename: "attributeName",
  attributetype: "attributeType",
};

function escapeText(value: string): string {
  const replacements: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "{": "{'{'}",
    "}": "{'}'}",
  };
  return value.replace(/[&<>{}]/g, (char) => replacements[char] ?? char);
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "&#10;");
}

function cssPropertyToReact(property: string): string {
  if (property.startsWith("--")) return property;
  return property.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

export function cssToReactStyle(style: string): string | null {
  const parts: string[] = [];
  for (const declaration of style.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon === -1) continue;
    const property = declaration.slice(0, colon).trim();
    const rawValue = declaration.slice(colon + 1).trim();
    if (!property || !rawValue) continue;
    if (/javascript:|expression\s*\(|url\s*\(\s*['"]?\s*javascript:/i.test(rawValue)) continue;
    const key = property.startsWith("--") ? JSON.stringify(property) : cssPropertyToReact(property);
    parts.push(`${key}: ${JSON.stringify(rawValue)}`);
  }
  if (parts.length === 0) return null;
  return `{{ ${parts.join(", ")} }}`;
}

function reactAttrName(rawName: string): string {
  const lower = rawName.toLowerCase();
  if (lower === "class") return "className";
  if (lower === "for") return "htmlFor";
  if (lower.startsWith("data-") || lower.startsWith("aria-")) return lower;
  const renamed = ATTR_RENAMES[lower];
  if (renamed) return renamed;
  return rawName.replace(/[-:]([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

function serializeAttributes(element: Element): string {
  const chunks: string[] = [];
  for (const attr of Array.from(element.attributes)) {
    const rawName = attr.name;
    const lower = rawName.toLowerCase();
    if (lower.startsWith("on") || lower === "srcdoc") continue;
    if (rawName === "style") {
      const style = cssToReactStyle(attr.value);
      if (style) chunks.push(`style=${style}`);
      continue;
    }
    const name = reactAttrName(rawName);
    if (BOOLEAN_ATTRS.has(lower)) {
      if (attr.value.trim().toLowerCase() !== "false") chunks.push(name);
      continue;
    }
    chunks.push(`${name}="${escapeAttr(attr.value)}"`);
  }
  return chunks.length ? ` ${chunks.join(" ")}` : "";
}

function tagNameFor(element: Element): string {
  if (element.namespaceURI === SVG_NS) return element.tagName;
  return element.tagName.toLowerCase();
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function isBlockElement(element: Element): boolean {
  if (element.namespaceURI === SVG_NS) return false;
  return BLOCK_TAGS.has(element.tagName.toLowerCase());
}

function meaningfulChildren(element: Element): Node[] {
  return Array.from(element.childNodes).filter((node) => {
    if (isElement(node)) return true;
    if (node.nodeType === 3) return Boolean(node.textContent?.trim());
    return false;
  });
}

function inlineNode(node: Node, preserveWhitespace: boolean): string {
  if (node.nodeType === 3) {
    const text = node.textContent || "";
    return escapeText(preserveWhitespace ? text : text.replace(/\s+/g, " "));
  }
  if (isElement(node)) return inlineElement(node, false);
  return "";
}

function inlineElement(element: Element, trimEdges: boolean): string {
  const tag = tagNameFor(element);
  const attrs = serializeAttributes(element);
  if (VOID_TAGS.has(tag.toLowerCase())) return `<${tag}${attrs} />`;
  if (element.namespaceURI === SVG_NS && element.childNodes.length === 0) {
    return `<${tag}${attrs} />`;
  }

  const preserve = tag.toLowerCase() === "pre" || tag.toLowerCase() === "textarea";
  const childNodes = Array.from(element.childNodes).filter((node) => {
    if (isElement(node)) return true;
    if (node.nodeType === 3) return preserve || Boolean(node.textContent?.trim()) || element.childNodes.length === 1;
    return false;
  });

  let inner = childNodes.map((child) => inlineNode(child, preserve)).join("");
  if (!preserve && trimEdges) inner = inner.trim();
  return `<${tag}${attrs}>${inner}</${tag}>`;
}

function indent(depth: number): string {
  return "  ".repeat(depth);
}

function prettyElement(element: Element, depth: number): string {
  const tag = tagNameFor(element);
  const lower = tag.toLowerCase();
  const attrs = serializeAttributes(element);
  const pad = indent(depth);

  if (VOID_TAGS.has(lower)) return `${pad}<${tag}${attrs} />`;

  if (element.namespaceURI === SVG_NS || !BLOCK_TAGS.has(lower)) {
    return `${pad}${inlineElement(element, true)}`;
  }

  const children = meaningfulChildren(element);
  if (children.length === 0) return `${pad}<${tag}${attrs} />`;

  const allBlock = children.every((child) => isElement(child) && isBlockElement(child));
  if (!allBlock) return `${pad}${inlineElement(element, true)}`;

  const lines = [`${pad}<${tag}${attrs}>`];
  for (const child of children) {
    if (isElement(child)) lines.push(prettyElement(child, depth + 1));
  }
  lines.push(`${pad}</${tag}>`);
  return lines.join("\n");
}

/**
 * Converts HTML + Tailwind markup into a self-contained React component that
 * uses JSX and Tailwind classes. The DOM parser repairs malformed markup.
 */
export function htmlToReactTsx(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const body = doc.body;

  const bodyClass = (body.getAttribute("class") || "").trim();
  const wrapperClasses = `min-h-screen${bodyClass ? ` ${bodyClass}` : ""}`;
  const bodyStyle = body.getAttribute("style") ? cssToReactStyle(body.getAttribute("style") || "") : null;

  const children = meaningfulChildren(body);
  const wrapperOpen = `<div className="${escapeAttr(wrapperClasses)}"${bodyStyle ? ` style=${bodyStyle}` : ""}>`;

  let inner: string;
  if (children.length === 0) {
    inner = `${indent(3)}<div className="min-h-screen bg-stone-50" />`;
  } else if (children.every((child) => isElement(child) && isBlockElement(child))) {
    inner = children.map((child) => prettyElement(child as Element, 3)).join("\n");
  } else {
    inner = `${indent(3)}${children
      .filter((child) => isElement(child) || child.nodeType === 3)
      .map((child) => inlineNode(child, false))
      .join("")
      .trim()}`;
  }

  return `// Generated by Screenshot to Code. Add Tailwind CSS before rendering.
export default function GeneratedUI() {
  return (
    ${wrapperOpen}
${inner}
    </div>
  );
}
`;
}
