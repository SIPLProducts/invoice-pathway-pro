import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3.25.76";
import { decryptLlmKey, encryptLlmKey } from "../_shared/llmCrypto.ts";
import {
  isProvider,
  normalizeLlmSettings,
  type LlmProvider,
} from "../_shared/llmConfig.ts";
import { listManagedOcrModels } from "../_shared/llmManaged.ts";
import { listClientProviderModels, providerErrorMessage } from "../_shared/llmProviders.ts";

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

async function caller(req: Request) {
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization) throw new HttpError(401, "Sign in to manage LLM settings");
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new HttpError(401, "Your session is invalid or expired");
  const { data: profile } = await service.from("profiles").select("status,deleted_at").eq("id", data.user.id).maybeSingle();
  if (!profile || profile.status !== "active" || profile.deleted_at) throw new HttpError(403, "Your account is not active");
  return data.user;
}

async function authorize(userId: string, action: "view" | "edit") {
  const { data, error } = await service.rpc("has_permission", {
    _user_id: userId,
    _screen_key: "llm_settings",
    _action: action,
  });
  if (error || data !== true) throw new HttpError(403, "You do not have LLM Settings permission");
}

async function settingsRow() {
  const { data, error } = await service.from("llm_settings").select("*").eq("setting_key", "ocr").maybeSingle();
  if (error || !data) throw new HttpError(500, "OCR settings are not initialized");
  return data;
}

async function credentialsStatus() {
  const setting = await settingsRow();
  const { data, error } = await service.from("llm_credentials").select("provider").eq("setting_id", setting.id);
  if (error) throw new HttpError(500, "Could not read credential status");
  const configured = new Set((data ?? []).map((row) => row.provider));
  return {
    google: configured.has("google"),
    openai: configured.has("openai"),
    anthropic: configured.has("anthropic"),
  };
}

async function sanitizedSettings() {
  const setting = await settingsRow();
  return {
    settings: {
      provider: setting.provider,
      model: setting.model,
      extraction_instructions: setting.extraction_instructions,
      confidence_threshold: Number(setting.confidence_threshold),
      highlight_low_confidence: setting.highlight_low_confidence,
      updated_at: setting.updated_at,
    },
    credentials: await credentialsStatus(),
  };
}

async function resolveKey(provider: Exclude<LlmProvider, "lovable">, supplied?: string) {
  const key = supplied?.trim();
  if (key) return key;
  const setting = await settingsRow();
  const { data, error } = await service.from("llm_credentials")
    .select("encrypted_key").eq("setting_id", setting.id).eq("provider", provider).maybeSingle();
  if (error || !data) throw new HttpError(400, `No ${provider} API key is configured`);
  return decryptLlmKey(data.encrypted_key, ENCRYPTION_KEY);
}

async function modelsFor(provider: LlmProvider, suppliedKey?: string) {
  if (provider === "lovable") return listManagedOcrModels();
  return listClientProviderModels(provider, await resolveKey(provider, suppliedKey));
}

const ProviderSchema = z.object({ provider: z.enum(["lovable", "google", "openai", "anthropic"]), apiKey: z.string().max(500).optional() });
const SaveSchema = ProviderSchema.extend({
  model: z.string().trim().min(1).max(200),
  extraction_instructions: z.string().max(8000).default(""),
  confidence_threshold: z.number().min(0).max(1),
  highlight_low_confidence: z.boolean(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const user = await caller(req);
    const body = await req.json().catch(() => ({})) as { action?: string; payload?: Record<string, unknown> };
    const action = String(body.action ?? "");
    const payload = body.payload ?? {};

    if (action === "get_settings") {
      await authorize(user.id, "view");
      return json(await sanitizedSettings());
    }
    if (action === "list_models") {
      await authorize(user.id, "view");
      const parsed = ProviderSchema.parse(payload);
      const models = await modelsFor(parsed.provider, parsed.apiKey);
      return json({ models });
    }
    if (action === "test_connection") {
      await authorize(user.id, "edit");
      const parsed = ProviderSchema.parse(payload);
      const models = await modelsFor(parsed.provider, parsed.apiKey);
      if (!models.length) throw new HttpError(400, "The connection works, but no supported OCR models are available");
      return json({ ok: true, models });
    }
    if (action === "save_settings") {
      await authorize(user.id, "edit");
      const parsed = SaveSchema.parse(payload);
      const settings = normalizeLlmSettings(parsed);
      const models = await modelsFor(settings.provider, parsed.apiKey);
      if (!models.some((model) => model.id === settings.model)) {
        throw new HttpError(400, "Choose a model available to the selected provider connection");
      }
      if (settings.provider !== "lovable" && parsed.apiKey?.trim()) {
        const setting = await settingsRow();
        const encryptedKey = await encryptLlmKey(parsed.apiKey.trim(), ENCRYPTION_KEY);
        const { error } = await service.from("llm_credentials").upsert({
          setting_id: setting.id,
          provider: settings.provider,
          encrypted_key: encryptedKey,
        }, { onConflict: "setting_id,provider" });
        if (error) throw new HttpError(500, "Could not save the encrypted provider key");
      }
      const setting = await settingsRow();
      const { error } = await service.from("llm_settings").update({
        ...settings,
        updated_by: user.id,
      }).eq("id", setting.id);
      if (error) throw new HttpError(500, "Could not save LLM settings");
      return json({ ok: true, ...(await sanitizedSettings()) });
    }
    if (action === "clear_key") {
      await authorize(user.id, "edit");
      const parsed = ProviderSchema.parse(payload);
      if (!isProvider(parsed.provider) || parsed.provider === "lovable") throw new HttpError(400, "Choose a client-owned provider");
      const setting = await settingsRow();
      const { error } = await service.from("llm_credentials").delete()
        .eq("setting_id", setting.id).eq("provider", parsed.provider);
      if (error) throw new HttpError(500, "Could not clear the provider key");
      return json({ ok: true, ...(await sanitizedSettings()) });
    }
    throw new HttpError(400, "Unknown LLM settings action");
  } catch (error) {
    if (error instanceof z.ZodError) return json({ error: "Check the provider, model, key, and confidence values" }, 400);
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    if (error instanceof Error && /managed AI model availability/.test(error.message)) return json({ error: error.message }, 502);
    return json({ error: providerErrorMessage(error) }, error instanceof Error && "status" in error ? Number(error.status) : 500);
  }
});
