import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { GatewayError } from "npm:@lovable.dev/ai-gateway";
import { z } from "npm:zod@3.25.76";
import { decryptLlmKey } from "../_shared/llmCrypto.ts";
import { buildExtractionPrompt, normalizeLlmSettings, OcrOutputError } from "../_shared/llmConfig.ts";
import { extractWithManagedModel } from "../_shared/llmManaged.ts";
import { extractWithClientProvider, providerErrorMessage, ProviderRequestError } from "../_shared/llmProviders.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const ENCRYPTION_KEY = Deno.env.get("LLM_KEY_ENCRYPTION_KEY") ?? "";
const service = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const FieldSchema = z.object({
  key: z.string().trim().min(1).max(150),
  label: z.string().max(300).optional(),
  type: z.enum(["string", "number", "boolean", "date", "time"]).optional(),
});
const BodySchema = z.object({
  fileBase64: z.string().min(1).max(30_000_000),
  mimeType: z.string().regex(/^(image\/(png|jpeg|jpg|webp|gif)|application\/pdf)$/),
  headerFields: z.array(FieldSchema).max(200).default([]),
  itemFields: z.array(FieldSchema).max(200).default([]),
});

async function authorize(req: Request) {
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization) throw new HttpError(401, "Sign in to use OCR extraction");
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new HttpError(401, "Your session is invalid or expired");
  const { data: allowed, error: permissionError } = await service.rpc("has_permission", {
    _user_id: data.user.id,
    _screen_key: "gate_entries",
    _action: "view",
  });
  if (permissionError || allowed !== true) throw new HttpError(403, "You do not have OCR Capture permission");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const requestId = crypto.randomUUID();
  let stage = "authorization";
  let provider = "unknown";
  const failure = (message: string, status: number) => json({ error: message, requestId }, status);
  try {
    await authorize(req);
    stage = "input";
    const body = BodySchema.parse(await req.json());
    stage = "settings";
    const { data: stored, error: settingsError } = await service.from("llm_settings").select("*").eq("setting_key", "ocr").maybeSingle();
    if (settingsError || !stored) throw new HttpError(500, "OCR settings are not initialized");
    const settings = normalizeLlmSettings({
      provider: stored.provider,
      model: stored.model,
      extraction_instructions: stored.extraction_instructions,
      confidence_threshold: Number(stored.confidence_threshold),
      highlight_low_confidence: stored.highlight_low_confidence,
    });
    const prompt = buildExtractionPrompt(body.headerFields, body.itemFields, settings.extraction_instructions);
    provider = settings.provider;
    stage = "extraction";
    const result = settings.provider === "lovable"
      ? await extractWithManagedModel(settings.model, prompt, body.fileBase64, body.mimeType, body.headerFields, body.itemFields)
      : await (async () => {
        if (settings.provider === "lovable") throw new HttpError(400, "Select a client-owned OCR provider");
        const { data: credential, error } = await service.from("llm_credentials")
          .select("encrypted_key").eq("setting_id", stored.id).eq("provider", settings.provider).maybeSingle();
        if (error || !credential) throw new HttpError(400, `No ${settings.provider} API key is configured`);
        if (!ENCRYPTION_KEY) throw new HttpError(500, "OCR key encryption is not configured on this server. Configure it and save the provider key in OCR LLM Settings.");
        let apiKey: string;
        try { apiKey = await decryptLlmKey(credential.encrypted_key, ENCRYPTION_KEY); }
        catch { throw new HttpError(500, "This server cannot decrypt the saved OCR provider key. Check its encryption configuration and re-save the provider key in OCR LLM Settings."); }
        return extractWithClientProvider(
          settings.provider,
          settings.model,
          apiKey,
          prompt,
          body.fileBase64,
          body.mimeType,
          body.headerFields,
          body.itemFields,
        );
      })();
    return json({
      ...result,
      confidenceThreshold: settings.confidence_threshold,
      highlightLowConfidence: settings.highlight_low_confidence,
      provider: settings.provider,
      model: settings.model,
    });
  } catch (error) {
    console.error("ocr-invoice failure", { requestId, stage, provider,
      category: error instanceof OcrOutputError ? error.category : error instanceof GatewayError ? error.code : error instanceof Error ? error.name : "unknown",
      status: error instanceof GatewayError ? error.httpStatus : error instanceof HttpError || error instanceof ProviderRequestError ? error.status : undefined });
    if (error instanceof z.ZodError) return failure("Choose a valid image or PDF and configured SAP fields", 400);
    if (error instanceof HttpError) return failure(error.message, error.status);
    if (error instanceof OcrOutputError) return failure(error.message, 502);
    if (error instanceof GatewayError) {
      if (error.httpStatus === 429) return failure("AI rate limit reached; wait and try again", 429);
      if (error.httpStatus === 402) return failure("AI credits are exhausted for the managed connection", 402);
      if (error.httpStatus === 401 || error.httpStatus === 403) return failure("The managed AI connection is not available", 502);
      return failure("The managed AI provider could not complete OCR. Your invoice pages are retained; check the request reference before retrying.", 502);
    }
    if (error instanceof ProviderRequestError) return failure(providerErrorMessage(error), error.status === 400 ? 400 : 502);
    if (error instanceof TypeError && stage === "extraction") return failure("The OCR connection or provider response failed. Your invoice pages are retained; check the server log using this reference.", 502);
    return failure("OCR extraction could not be completed. Check the server log using this reference; your invoice pages are retained.", 500);
  }
});
