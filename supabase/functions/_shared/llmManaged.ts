import { listModels, streamChatCompletion } from "npm:@lovable.dev/ai-gateway";
import type {} from "./ai-gateway/models.d.ts";
import {
  extractionSchema,
  MANAGED_OCR_MODELS,
  parseOcrOutput,
  requireOcrCompletion,
  OcrOutputError,
  type ExtractionResult,
  type FieldHint,
  type ModelOption,
} from "./llmConfig.ts";

export async function listManagedOcrModels(): Promise<ModelOption[]> {
  const catalog = await listModels();
  if (catalog.workspace_models !== "included") throw new Error("Managed AI model availability could not be verified");
  const available = new Set(
    catalog.data
      .filter((model) => {
        const modalities = model.modalities as { input?: string[]; output?: string[] } | undefined;
        return model.supported_surfaces.includes("chat-completions") &&
          modalities?.input?.includes("image") && modalities.output?.includes("text") && !model.deprecated;
      })
      .map((model) => model.id),
  );
  return MANAGED_OCR_MODELS.filter((model) => available.has(model.id));
}

type ManagedModel = typeof MANAGED_OCR_MODELS[number]["id"];

function isManagedModel(model: string): model is ManagedModel {
  return MANAGED_OCR_MODELS.some((option) => option.id === model);
}

export async function extractWithManagedModel(
  model: string,
  prompt: string,
  fileBase64: string,
  mimeType: string,
  headerFields: FieldHint[],
  itemFields: FieldHint[],
): Promise<ExtractionResult> {
  if (!isManagedModel(model)) throw new Error("Select an available managed OCR model");
  const messages = [
    { role: "system" as const, content: prompt },
    {
      role: "user" as const,
      content: [
        { type: "text" as const, text: "Extract the requested fields from this document." },
        { type: "image_url" as const, image_url: { url: `data:${mimeType};base64,${fileBase64}` } },
      ],
    },
  ];
  const tools = [{
    type: "function" as const,
    function: {
      name: "extract_invoice",
      description: "Return structured invoice data mapped to the requested keys.",
      parameters: extractionSchema(headerFields, itemFields),
    },
  }];
  const toolChoice = { type: "function" as const, function: { name: "extract_invoice" } };
  const stream = model === "google/gemini-3.8-flash"
    ? await streamChatCompletion({ model, messages, tools, tool_choice: toolChoice, max_tokens: 32768 })
    : await streamChatCompletion({ model, messages, tools, tool_choice: toolChoice, max_completion_tokens: 32768 });

  const calls = new Map<number, { name: string; arguments: string }>();
  let content = "";
  let completed = false;
  for await (const event of stream) {
    if (!("choices" in event)) continue;
    for (const choice of event.choices ?? []) {
      requireOcrCompletion(choice.finish_reason);
      if (["stop", "tool_calls", "function_call"].includes(choice.finish_reason ?? "")) completed = true;
      const delta = choice.delta;
      if (delta?.content) content += delta.content;
      for (const call of delta?.tool_calls ?? []) {
        const index = call.index ?? 0;
        const current = calls.get(index) ?? { name: "", arguments: "" };
        if (call.function?.name) current.name = call.function.name;
        if (call.function?.arguments) current.arguments += call.function.arguments;
        calls.set(index, current);
      }
    }
  }
  if (!completed) throw new OcrOutputError("incomplete_output", "AI ended without confirming a complete invoice response. No partial extraction was applied.");
  const call = [...calls.values()].find((candidate) => candidate.name === "extract_invoice") ?? calls.values().next().value;
  const args = call?.arguments || content;
  if (!args) throw new Error("AI returned no structured output");
  return parseOcrOutput(args);
}
