export const REMOTE_SYSTEM_PROMPT =
  "You are a senior front-end engineer. Reply with one complete static HTML document that uses Tailwind CSS utility classes. Output raw HTML only: start with <!DOCTYPE html> and end with </html>. Do not use Markdown fences, commentary, JavaScript, or external scripts.";

const CREATE_PROMPT = `You are a senior front-end engineer. Recreate the UI in this screenshot as one complete static HTML document using Tailwind CSS.

Rules:
- Output ONLY raw HTML. Start with <!DOCTYPE html> and end with </html>. No Markdown fences, no explanation.
- Use Tailwind utility classes for layout, colors, spacing, borders, shadows and type. Put class="..." on elements.
- Do not include <style> tags, custom CSS blocks, <link> tags or <script> tags. Use Tailwind classes only.
- Use semantic HTML: header, nav, main, section, footer, button, input, table, and so on.
- Match the screenshot's layout, hierarchy, colors, spacing, rounded corners and visible text as closely as possible.
- Use real text from the screenshot. If small text is unreadable, write short plausible text.
- For photos, logos, icons and charts, use CSS gradients, simple shapes or inline SVG. Do not use external image URLs or web fonts.
- Do not use JavaScript, event handlers or external stylesheets.
- Make it responsive: keep the desktop layout at md: and lg: sizes and stack columns cleanly on mobile.
- Set body background and text colors with Tailwind classes. Use font-serif for editorial headings when the screenshot uses serif type.
- Include <meta name="viewport" content="width=device-width, initial-scale=1">.
- Keep the markup compact, ideally under 1000 tokens. Do not add comments.

Write the complete HTML document now.`;

const EDIT_PROMPT = (previousHtml: string, instruction: string) => `You are a senior front-end engineer editing an existing UI made with HTML and Tailwind CSS.

Apply this requested change:
"${instruction}"

Rules:
- Change only what the request needs. Keep all other content, layout and colors the same.
- Keep it responsive and keep using Tailwind utility classes only.
- Do not add <style> tags, custom CSS blocks, <script> tags or external assets.
- Output ONLY the complete updated HTML document. Start with <!DOCTYPE html> and end with </html>. No Markdown fences, no explanation.
- Keep the markup compact. Do not add comments.

Current HTML:
${previousHtml}

Return the complete updated HTML now.`;

export interface PromptInput {
  instruction?: string;
  previousHtml?: string;
}

export function truncateForPrompt(html: string, maxChars = 24_000): string {
  if (html.length <= maxChars) return html;
  return `${html.slice(0, maxChars)}\n<!-- Earlier markup truncated to fit the context window -->`;
}

export function buildLocalPrompt(input: PromptInput = {}): string {
  const instruction = input.instruction?.trim();
  if (instruction && input.previousHtml) {
    return EDIT_PROMPT(truncateForPrompt(input.previousHtml), instruction);
  }
  return CREATE_PROMPT;
}

export function buildRemoteUserPrompt(input: PromptInput = {}): string {
  return buildLocalPrompt(input);
}

export function buildEditSummary(instruction: string, maxLength = 72): string {
  const clean = instruction.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}
