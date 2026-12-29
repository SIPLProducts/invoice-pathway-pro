import {
  extractionSchema,
  parseOcrOutput,
  requireOcrCompletion,
  type ExtractionResult,
  type FieldHint,
  type LlmProvider,
  type ModelOption,
} from "./llmConfig.ts";

export class ProviderRequestError extends Error {
  status: number;
  constructor(status: number, message?: string) {
    super(message || `AI provider returned HTTP ${status}`);
    this.status = status;
  }
}

type Fetcher = typeof fetch;

async function providerJson(response: Response) {
  if (!response.ok) throw new ProviderRequestError(response.status);
  return response.json();
}

function sortedUnique(models: ModelOption[]) {
  const unique = new Map(models.map((model) => [model.id, model]));
  return [...unique.values()].sort((a, b) => b.id.localeCompare(a.id)).slice(0, 60);
}

export async function listClientProviderModels(
  provider: Exclude<LlmProvider, "lovable">,
  apiKey: string,
  fetcher: Fetcher = fetch,
): Promise<ModelOption[]> {
  if (!apiKey) throw new ProviderRequestError(400, "Enter the provider API key first");
  if (provider === "google") {
    const response = await fetcher("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": apiKey, Accept: "application/json" },
    });
    const data = await providerJson(response) as { models?: { name?: string; displayName?: string; supportedGenerationMethods?: string[] }[] };
    return sortedUnique((data.models ?? [])
      .filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
      .map((model) => ({ id: String(model.name ?? "").replace(/^models\//, ""), name: model.displayName || "" }))
      .filter((model) => /gemini-(?:1\.5|[2-9])/i.test(model.id) && !/embedding|tts|image|imagen|aqa/i.test(model.id))
      .map((model) => ({ id: model.id, name: model.name || model.id })));
  }
  if (provider === "openai") {
    const response = await fetcher("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    });
    const data = await providerJson(response) as { data?: { id?: string }[] };
    return sortedUnique((data.data ?? [])
      .map((model) => String(model.id ?? ""))
      .filter((id) => /^(?:gpt-(?:4o|4\.1|4-turbo|4-vision|5|6)|chatgpt-4o)/i.test(id) && !/audio|realtime|transcribe|tts|embed|moderation|search|codex/i.test(id))
      .map((id) => ({ id, name: id })));
  }
  const response = await fetcher("https://api.anthropic.com/v1/models?limit=100", {
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", Accept: "application/json" },
  });
  const data = await providerJson(response) as { data?: { id?: string; display_name?: string }[] };
  return sortedUnique((data.data ?? [])
    .map((model) => ({ id: String(model.id ?? ""), name: model.display_name || "" }))
    .filter((model) => /^claude-(?:[3-9]|sonnet|opus|haiku|fable)/i.test(model.id))
    .map((model) => ({ id: model.id, name: model.name || model.id })));
}

function documentText() {
  return "Extract the requested fields from this document using the extract_invoice tool.";
}

export async function extractWithClientProvider(
  provider: Exclude<LlmProvider, "lovable">,
  model: string,
  apiKey: string,
  prompt: string,
  fileBase64: string,
  mimeType: string,
  headerFields: FieldHint[],
  itemFields: FieldHint[],
  fetcher: Fetcher = fetch,
): Promise<ExtractionResult> {
  const schema = extractionSchema(headerFields, itemFields);
  const dataUrl = `data:${mimeType};base64,${fileBase64}`;
  let response: Response;
  if (provider === "google") {
    response = await fetcher(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: "user", parts: [{ text: documentText() }, { inlineData: { mimeType, data: fileBase64 } }] }],
        tools: [{ functionDeclarations: [{ name: "extract_invoice", description: "Return structured invoice data mapped to the requested keys.", parametersJsonSchema: schema }] }],
        toolConfig: { functionCallingConfig: { mode: "ANY", allowedFunctionNames: ["extract_invoice"] } },
      }),
    });
    const data = await providerJson(response) as { candidates?: { finishReason?: string; content?: { parts?: { functionCall?: { args?: unknown } }[] } }[] };
    requireOcrCompletion(data.candidates?.[0]?.finishReason);
    const args = data.candidates?.[0]?.content?.parts?.find((part) => part.functionCall)?.functionCall?.args;
    if (!args) throw new ProviderRequestError(502, "AI returned no structured output");
    return parseOcrOutput(args);
  }
  if (provider === "openai") {
    const document = mimeType === "application/pdf"
      ? { type: "input_file", filename: "document.pdf", file_data: dataUrl }
      : { type: "input_image", image_url: dataUrl };
    response = await fetcher("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        model,
        instructions: prompt,
        input: [{ role: "user", content: [{ type: "input_text", text: documentText() }, document] }],
        tools: [{ type: "function", name: "extract_invoice", description: "Return structured invoice data mapped to the requested keys.", parameters: schema, strict: true }],
        tool_choice: { type: "function", name: "extract_invoice" },
      }),
    });
    const data = await providerJson(response) as { status?: string; incomplete_details?: { reason?: string }; output?: { type?: string; arguments?: string }[] };
    requireOcrCompletion(data.incomplete_details?.reason ?? data.status);
    const args = data.output?.find((item) => item.type === "function_call")?.arguments;
    if (!args) throw new ProviderRequestError(502, "AI returned no structured output");
    return parseOcrOutput(args);
  }
  const document = mimeType === "application/pdf"
    ? { type: "document", source: { type: "base64", media_type: mimeType, data: fileBase64 } }
    : { type: "image", source: { type: "base64", media_type: mimeType, data: fileBase64 } };
  response = await fetcher("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: 16384,
      system: prompt,
      messages: [{ role: "user", content: [document, { type: "text", text: documentText() }] }],
      tools: [{ name: "extract_invoice", description: "Return structured invoice data mapped to the requested keys.", input_schema: schema }],
      tool_choice: { type: "tool", name: "extract_invoice" },
    }),
  });
  const data = await providerJson(response) as { stop_reason?: string; content?: { type?: string; input?: unknown }[] };
  requireOcrCompletion(data.stop_reason);
  const args = data.content?.find((item) => item.type === "tool_use")?.input;
  if (!args) throw new ProviderRequestError(502, "AI returned no structured output");
  return parseOcrOutput(args);
}

export function providerErrorMessage(error: unknown) {
  const status = error instanceof ProviderRequestError ? error.status : 500;
  if (status === 400) return error instanceof Error ? error.message : "Check the AI settings";
  if (status === 401 || status === 403) return "The provider rejected the API key or model access";
  if (status === 402) return "The provider account has insufficient credits";
  if (status === 404) return "The selected model is unavailable for this provider account";
  if (status === 429) return "Provider rate limit reached; wait and try again";
  if (status === 502) return error instanceof Error ? error.message : "AI returned an invalid response";
  return "The AI provider could not complete the request";
}
