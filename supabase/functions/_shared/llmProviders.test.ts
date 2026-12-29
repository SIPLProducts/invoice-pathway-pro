import { assertEquals, assertRejects } from "jsr:@std/assert";
import { extractWithClientProvider, listClientProviderModels, ProviderRequestError } from "./llmProviders.ts";
import { OcrOutputError } from "./llmConfig.ts";

const okJson = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

Deno.test("providers reject truncated output even when structured arguments exist", async () => {
  const result = { header: {}, items: [{ Description: "partial" }], confidence: {} };
  for (const [provider, body] of [
    ["google", { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ functionCall: { args: result } }] } }] }],
    ["openai", { status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [{ type: "function_call", arguments: JSON.stringify(result) }] }],
    ["anthropic", { stop_reason: "max_tokens", content: [{ type: "tool_use", input: result }] }],
  ] as const) {
    await assertRejects(() => extractWithClientProvider(provider, "configured-model", "test-key", "rules", "ZmFrZQ==", "image/png", [], [], async () => okJson(body)), OcrOutputError);
  }
});

Deno.test("Google model discovery keeps text OCR models and excludes image-only variants", async () => {
  const models = await listClientProviderModels("google", "test-key", async () => okJson({ models: [
    { name: "models/gemini-2.5-flash", displayName: "Gemini Flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-2.5-flash-image", displayName: "Gemini Image", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-1.0-pro", displayName: "Gemini Text", supportedGenerationMethods: ["generateContent"] },
    { name: "models/text-embedding-004", displayName: "Embedding", supportedGenerationMethods: ["embedContent"] },
  ] }));
  assertEquals(models, [{ id: "gemini-2.5-flash", name: "Gemini Flash" }]);
});

Deno.test("OpenAI model discovery excludes audio and embedding models", async () => {
  const models = await listClientProviderModels("openai", "test-key", async () => okJson({ data: [
    { id: "gpt-5.4-mini" }, { id: "gpt-3.5-turbo" }, { id: "gpt-4o-mini-transcribe" }, { id: "text-embedding-3-large" },
  ] }));
  assertEquals(models.map((model) => model.id), ["gpt-5.4-mini"]);
});

Deno.test("Anthropic model discovery excludes pre-vision generations", async () => {
  const models = await listClientProviderModels("anthropic", "test-key", async () => okJson({ data: [
    { id: "claude-sonnet-5-5", display_name: "Claude Sonnet" }, { id: "claude-2.0", display_name: "Claude 2" }, { id: "claude-instant-1.2", display_name: "Claude Instant" },
  ] }));
  assertEquals(models.map((model) => model.id), ["claude-sonnet-5-5"]);
});

Deno.test("client provider errors never expose response bodies", async () => {
  const error = await assertRejects(() => listClientProviderModels("openai", "test-key", async () => new Response("sensitive-provider-detail", { status: 401 })), ProviderRequestError);
  assertEquals(error.status, 401);
  assertEquals(error.message.includes("sensitive-provider-detail"), false);
});

Deno.test("OpenAI OCR sends document and strict extraction schema server-side", async () => {
  let request: Request | undefined;
  const result = await extractWithClientProvider(
    "openai", "gpt-5.4-mini", "test-key", "fixed rules", "ZmFrZQ==", "image/png", [{ key: "GateId" }], [],
    async (input, init) => {
      request = new Request(input, init);
      return okJson({ output: [{ type: "function_call", arguments: JSON.stringify({ header: { GateId: "2001" }, items: [], confidence: { GateId: 0.9 } }) }] });
    },
  );
  const body = await request?.json() as { tools: { strict: boolean }[]; input: { content: { type: string }[] }[] };
  assertEquals(body.tools[0].strict, true);
  assertEquals(body.input[0].content.some((part) => part.type === "input_image"), true);
  assertEquals(result.header.GateId, "2001");
});
