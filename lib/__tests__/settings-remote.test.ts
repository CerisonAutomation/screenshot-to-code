// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chatCompletionsUrl,
  loadRemoteKey,
  loadRemoteSettings,
  saveRemoteKey,
  saveRemoteSettings,
  validateRemoteSettings,
} from "../settings";
import {
  RemoteGenerationError,
  buildRemoteMessages,
  extractCompletionText,
  generateWithOpenAICompatible,
} from "../remote";

describe("remote settings", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("is off by default with an empty model", () => {
    const settings = loadRemoteSettings();
    expect(settings.enabled).toBe(false);
    expect(settings.model).toBe("");
    expect(settings.baseUrl).toBe("https://api.openai.com/v1");
  });

  it("round-trips settings and normalizes the base URL", () => {
    saveRemoteSettings({
      enabled: true,
      baseUrl: "http://localhost:11434/v1///",
      model: " llama3.2-vision ",
    });
    expect(loadRemoteSettings()).toEqual({
      enabled: true,
      baseUrl: "http://localhost:11434/v1",
      model: "llama3.2-vision",
    });
  });

  it("treats any stored value other than true as disabled", () => {
    window.localStorage.setItem(
      "s2c:remote:v1",
      JSON.stringify({ enabled: "yes", baseUrl: "https://x.test/v1", model: "m" }),
    );
    expect(loadRemoteSettings().enabled).toBe(false);
  });

  it("keeps the API key in sessionStorage, not localStorage", () => {
    saveRemoteKey("sk-test");
    expect(loadRemoteKey()).toBe("sk-test");
    expect(window.localStorage.getItem("s2c:remote-key:v1")).toBeNull();
    saveRemoteKey("");
    expect(loadRemoteKey()).toBe("");
  });

  it("validates enabled settings only", () => {
    expect(validateRemoteSettings({ enabled: false, baseUrl: "nope", model: "" })).toBeNull();
    expect(
      validateRemoteSettings({ enabled: true, baseUrl: "", model: "m" }),
    ).toContain("base URL");
    expect(
      validateRemoteSettings({ enabled: true, baseUrl: "ftp://x.test/v1", model: "m" }),
    ).toContain("http");
    expect(
      validateRemoteSettings({ enabled: true, baseUrl: "https://x.test/v1", model: " " }),
    ).toContain("model name");
    expect(
      validateRemoteSettings({ enabled: true, baseUrl: "https://x.test/v1", model: "m" }),
    ).toBeNull();
  });

  it("builds the chat completions URL", () => {
    expect(chatCompletionsUrl("https://api.openai.com/v1/")).toBe(
      "https://api.openai.com/v1/chat/completions",
    );
    expect(chatCompletionsUrl("https://x.test/v1/chat/completions/")).toBe(
      "https://x.test/v1/chat/completions",
    );
  });
});

describe("OpenAI-compatible generation", () => {
  const input = {
    imageDataUrl: "data:image/jpeg;base64,AAAA",
    previousHtml: "<!DOCTYPE html><html><body><button>Buy</button></body></html>",
    instruction: "Make the button bigger",
  };
  const config = {
    baseUrl: "https://models.example/v1",
    model: "vision-model",
    apiKey: "sk-secret",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds a system message and an image + text user message", () => {
    const messages = buildRemoteMessages(input);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("Tailwind");
    const userContent = messages[1].content as Array<{ type: string; text?: string }>;
    expect(userContent[0].text).toContain("Make the button bigger");
    expect(userContent[1].type).toBe("image_url");
  });

  it("reads string and array content from a completion", () => {
    expect(extractCompletionText({ choices: [{ message: { content: " hello " } }] })).toBe(" hello ");
    expect(
      extractCompletionText({
        choices: [{ message: { content: [{ type: "text", text: "<html>" }, { type: "text", text: "</html>" }] } }],
      }),
    ).toBe("<html></html>");
    expect(extractCompletionText({ choices: [] })).toBeNull();
  });

  it("sends the right request and returns the raw completion", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: "<!DOCTYPE html><html><body><p>OK</p></body></html>" } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateWithOpenAICompatible(config, input);
    expect(result.raw).toContain("<p>OK</p>");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://models.example/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-secret");
    const body = JSON.parse(String(init.body)) as { model: string; messages: unknown[]; stream: boolean };
    expect(body.model).toBe("vision-model");
    expect(body.stream).toBe(false);
    expect(body.messages).toHaveLength(2);
  });

  it("omits Authorization when no key is given", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "<html></html>" } }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await generateWithOpenAICompatible({ ...config, apiKey: "" }, input);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("surfaces an endpoint error message and status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { message: "Invalid API key" } }), { status: 401 }),
      ),
    );
    await expect(generateWithOpenAICompatible(config, input)).rejects.toMatchObject({
      name: "RemoteGenerationError",
      message: "Endpoint returned 401: Invalid API key",
    });
  });

  it("gives a CORS hint when the network request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const error = await generateWithOpenAICompatible(config, input).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(RemoteGenerationError);
    expect((error as RemoteGenerationError).hint).toContain("CORS");
  });

  it("treats an empty completion as an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "" } }] }), { status: 200 })),
    );
    await expect(generateWithOpenAICompatible(config, input)).rejects.toThrow("without any text");
  });
});
