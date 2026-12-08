export const LLM_PROVIDERS = ["lovable", "google", "openai", "anthropic"] as const;
export type LlmProvider = typeof LLM_PROVIDERS[number];

export interface FieldHint {
  key: string;
  label?: string;
  type?: "string" | "number" | "boolean" | "date" | "time";
}

export interface LlmSettings {
  provider: LlmProvider;
  model: string;
  extraction_instructions: string;
  confidence_threshold: number;
  highlight_low_confidence: boolean;
}

export interface ModelOption {
  id: string;
  name: string;
}

export interface ExtractionResult {
  header: Record<string, unknown>;
  items: Record<string, unknown>[];
  confidence: Record<string, number>;
}

export const DEFAULT_LLM_SETTINGS: LlmSettings = {
  provider: "lovable",
  model: "google/gemini-3.8-flash",
  extraction_instructions: "",
  confidence_threshold: 0.7,
  highlight_low_confidence: true,
};

/** Managed models with typed chat-completion contracts generated for this project. */
export const MANAGED_OCR_MODELS: ModelOption[] = [
  { id: "google/gemini-3.8-flash", name: "Gemini 3.8 Flash" },
  { id: "openai/gpt-5.4-mini", name: "GPT-5.4 Mini" },
];

export function isProvider(value: unknown): value is LlmProvider {
  return typeof value === "string" && (LLM_PROVIDERS as readonly string[]).includes(value);
}

export function normalizeLlmSettings(input: Partial<LlmSettings>): LlmSettings {
  if (!isProvider(input.provider)) throw new Error("Choose a valid AI provider");
  const model = String(input.model ?? "").trim();
  if (!model || model.length > 200) throw new Error("Choose a valid OCR model");
  const threshold = Number(input.confidence_threshold);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new Error("Confidence threshold must be between 0 and 100");
  }
  const instructions = String(input.extraction_instructions ?? "").trim();
  if (instructions.length > 8000) throw new Error("Extraction instructions must be 8,000 characters or fewer");
  return {
    provider: input.provider,
    model,
    extraction_instructions: instructions,
    confidence_threshold: threshold,
    highlight_low_confidence: input.highlight_low_confidence !== false,
  };
}

export function jsonSchemaForFields(fields: FieldHint[]) {
  const properties: Record<string, unknown> = {};
  for (const field of fields) {
    if (!field.key) continue;
    const type = field.type === "number" ? "number" : field.type === "boolean" ? "boolean" : "string";
    properties[field.key] = {
      type: [type, "null"],
      description: field.label || field.key,
    };
  }
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  };
}

export function extractionSchema(headerFields: FieldHint[], itemFields: FieldHint[]) {
  return {
    type: "object",
    properties: {
      header: jsonSchemaForFields(headerFields),
      items: { type: "array", items: jsonSchemaForFields(itemFields) },
      confidence: {
        type: "object",
        additionalProperties: { type: "number", minimum: 0, maximum: 1 },
      },
    },
    required: ["header", "items", "confidence"],
    additionalProperties: false,
  };
}

export function buildExtractionPrompt(
  headerFields: FieldHint[],
  itemFields: FieldHint[],
  customInstructions = "",
) {
  const headerHints = headerFields
    .map((field) => `- ${field.key} (${field.label || field.key}) — ${field.type || "string"}`)
    .join("\n");
  const itemHints = itemFields
    .map((field) => `- ${field.key} (${field.label || field.key}) — ${field.type || "string"}`)
    .join("\n");
  const custom = customInstructions.trim();
  return `You are an OCR + invoice/gate-pass data extraction assistant.
Look at the attached document (which may be an image of an invoice, gate pass, delivery challan, or a multi-page PDF) and extract the requested fields.

HEADER FIELDS to extract (single object):
${headerHints || "(none)"}

LINE ITEM FIELDS to extract (one object per line/material row):
${itemHints || "(none)"}

Mandatory rules:
- Use the EXACT field keys above.
- For numeric fields, return numbers (not strings). Strip currency symbols, commas, units.
- For date fields, return ISO format YYYY-MM-DD.
- For time fields, return HH:MM:SS (24h).
- If a field is not found, return null for that key (do not guess).
- For line items, return one object per visible material/service row. If no line items are detected, return an empty array.
- Return a confidence object: per field key, a number from 0 to 1 indicating extraction confidence.
${custom ? `\nAdditional administrator instructions (the mandatory rules above still apply):\n${custom}` : ""}`;
}

export function normalizeExtractionResult(value: unknown): ExtractionResult {
  const result = (value && typeof value === "object" ? value : {}) as Partial<ExtractionResult>;
  const confidence: Record<string, number> = {};
  for (const [key, raw] of Object.entries(result.confidence ?? {})) {
    const score = Number(raw);
    if (Number.isFinite(score)) confidence[key] = Math.min(1, Math.max(0, score));
  }
  return {
    header: result.header && typeof result.header === "object" ? result.header : {},
    items: Array.isArray(result.items)
      ? result.items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
      : [],
    confidence,
  };
}
