import { supabase } from "@/integrations/supabase/client";

export type LlmProvider = "lovable" | "google" | "openai" | "anthropic";

export interface LlmSettings {
  provider: LlmProvider;
  model: string;
  extraction_instructions: string;
  confidence_threshold: number;
  highlight_low_confidence: boolean;
  updated_at?: string;
}

export interface LlmModelOption {
  id: string;
  name: string;
}

export interface LlmSettingsResponse {
  settings: LlmSettings;
  credentials: Record<"google" | "openai" | "anthropic", boolean>;
}

export const DEFAULT_LLM_SETTINGS: LlmSettings = {
  provider: "lovable",
  model: "google/gemini-3.8-flash",
  extraction_instructions: "",
  confidence_threshold: 0.7,
  highlight_low_confidence: true,
};

export const PROVIDER_LABELS: Record<LlmProvider, string> = {
  lovable: "Lovable AI",
  google: "Google Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

export async function ocrInvocationMessage(error: { message?: string; context?: Response }): Promise<string> {
  try {
    const body = await error.context?.clone().json();
    if (typeof body?.error === "string" && body.error.trim()) {
      return body.error + (typeof body.requestId === "string" ? ` (Reference: ${body.requestId})` : "");
    }
  } catch { /* Non-JSON gateway responses retain a useful local fallback. */ }
  return error.message || "OCR failed. Your invoice pages are retained; try again after checking the connection.";
}

export async function callLlmSettings<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("llm-settings", { body: { action, payload } });
  if (error) {
    const context = (error as unknown as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      try {
        const body = await context.json();
        if (body?.error) throw new Error(body.error);
      } catch (caught) {
        if (caught instanceof Error && caught.message !== error.message) throw caught;
      }
    }
    throw new Error(error.message);
  }
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as T;
}

export function lowConfidenceKeys(
  confidence: Record<string, number>,
  threshold: number,
  enabled = true,
) {
  if (!enabled) return [];
  return Object.entries(confidence)
    .filter(([, score]) => Number.isFinite(score) && score < threshold)
    .map(([key]) => key);
}
