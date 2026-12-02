import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { confirmAction } from "@/lib/alerts";
import {
  callLlmSettings,
  DEFAULT_LLM_SETTINGS,
  PROVIDER_LABELS,
  type LlmModelOption,
  type LlmProvider,
  type LlmSettings,
  type LlmSettingsResponse,
} from "@/lib/llmSettings";

const providers = Object.entries(PROVIDER_LABELS) as [LlmProvider, string][];

export default function LLMSettings() {
  const { can } = useAuth();
  const editable = can("llm_settings", "edit");
  const [settings, setSettings] = useState<LlmSettings>(DEFAULT_LLM_SETTINGS);
  const [credentials, setCredentials] = useState({ google: false, openai: false, anthropic: false });
  const [models, setModels] = useState<LlmModelOption[]>([]);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tested, setTested] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const keyConfigured = settings.provider !== "lovable" && credentials[settings.provider];

  const loadModels = useCallback(async (provider: LlmProvider, suppliedKey?: string) => {
    setModelsLoading(true);
    try {
      const result = await callLlmSettings<{ models: LlmModelOption[] }>("list_models", {
        provider,
        ...(suppliedKey ? { apiKey: suppliedKey } : {}),
      });
      setModels(result.models);
      setSettings((current) => ({
        ...current,
        model: result.models.some((model) => model.id === current.model) ? current.model : result.models[0]?.id ?? "",
      }));
      return result.models;
    } catch (error) {
      setModels([]);
      setSettings((current) => ({ ...current, model: "" }));
      toast.error(error instanceof Error ? error.message : "Could not load OCR models");
      return [];
    } finally {
      setModelsLoading(false);
    }
  }, []);

  const applySnapshot = (snapshot: LlmSettingsResponse) => {
    setSettings(snapshot.settings);
    setCredentials(snapshot.credentials);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snapshot = await callLlmSettings<LlmSettingsResponse>("get_settings");
      applySnapshot(snapshot);
      if (snapshot.settings.provider === "lovable" || snapshot.credentials[snapshot.settings.provider]) {
        await loadModels(snapshot.settings.provider);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load LLM settings");
    } finally {
      setLoading(false);
    }
  }, [loadModels]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeProvider = async (provider: LlmProvider) => {
    setSettings((current) => ({ ...current, provider, model: "" }));
    setModels([]);
    setApiKey("");
    setTested(false);
    if (provider === "lovable" || credentials[provider]) await loadModels(provider);
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      const result = await callLlmSettings<{ ok: boolean; models: LlmModelOption[] }>("test_connection", {
        provider: settings.provider,
        ...(apiKey ? { apiKey } : {}),
      });
      setModels(result.models);
      setSettings((current) => ({
        ...current,
        model: result.models.some((model) => model.id === current.model) ? current.model : result.models[0]?.id ?? "",
      }));
      setTested(true);
      toast.success(`${PROVIDER_LABELS[settings.provider]} connection successful`, {
        description: `${result.models.length} OCR-capable model${result.models.length === 1 ? "" : "s"} available.`,
      });
    } catch (error) {
      setTested(false);
      toast.error(error instanceof Error ? error.message : "Connection test failed");
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    setAttempted(true);
    if (!settings.model) return toast.error("Choose an available OCR model");
    if (settings.provider !== "lovable" && !keyConfigured && !apiKey.trim()) {
      return toast.error("Enter and test the client provider key before saving");
    }
    setSaving(true);
    try {
      const result = await callLlmSettings<LlmSettingsResponse & { ok: boolean }>("save_settings", {
        ...settings,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      });
      applySnapshot(result);
      setApiKey("");
      setTested(false);
      toast.success("LLM settings saved", {
        description: `${PROVIDER_LABELS[result.settings.provider]} · ${result.settings.model}`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save LLM settings");
    } finally {
      setSaving(false);
    }
  };

  const clearKey = async () => {
    if (settings.provider === "lovable") return;
    const provider = settings.provider;
    if (!await confirmAction(
      `Clear ${PROVIDER_LABELS[provider]} key?`,
      "OCR will require a new key before this provider can be used again.",
      "Clear key",
      "danger",
    )) return;
    try {
      const result = await callLlmSettings<LlmSettingsResponse & { ok: boolean }>("clear_key", { provider });
      applySnapshot(result);
      setApiKey("");
      setModels([]);
      setTested(false);
      toast.success("Provider key cleared");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not clear the provider key");
    }
  };

  const reset = () => {
    setSettings(DEFAULT_LLM_SETTINGS);
    setApiKey("");
    setTested(false);
    setAttempted(false);
    void loadModels("lovable");
    toast.message("Defaults restored on the form", { description: "Save settings to apply them." });
  };

  if (loading) {
    return <div className="flex min-h-[45vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        title="LLM Settings"
        description="Configure document OCR for managed AI or the client’s own provider account."
        actions={
          editable ? (
            <>
              <Button variant="ghost" size="sm" onClick={reset}><RotateCcw /> Reset to defaults</Button>
              <Button variant="success" size="sm" onClick={save} disabled={saving || modelsLoading}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? "Saving…" : "Save settings"}
              </Button>
            </>
          ) : <Badge variant="outline">View only</Badge>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="portal-card rounded-xl border bg-card p-5 shadow-card">
          <div className="portal-header-strip portal-header-inset flex items-start gap-3">
            <div className="rounded-lg bg-gradient-primary p-2.5 text-primary-foreground"><BrainCircuit className="h-5 w-5" /></div>
            <div>
              <h2 className="font-display text-base font-semibold">Provider & OCR model</h2>
              <p className="mt-1 text-xs text-muted-foreground">Model choices update for the selected connection.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="llm-provider">AI provider</Label>
              <Select value={settings.provider} onValueChange={(value) => void changeProvider(value as LlmProvider)} disabled={!editable || saving}>
                <SelectTrigger id="llm-provider" className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {providers.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
              {settings.provider === "lovable"
                ? "Uses the project’s managed AI connection. No provider key is required."
                : "The key is tested and encrypted by the backend. It is never returned to this browser after saving."}
            </div>

            {settings.provider !== "lovable" && (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <Label htmlFor="provider-key">Client API key</Label>
                  <Badge variant={keyConfigured ? "default" : "outline"} className={keyConfigured ? "bg-success text-success-foreground" : ""}>
                    <ShieldCheck /> {keyConfigured ? "Key configured" : "Key required"}
                  </Badge>
                </div>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="provider-key"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(event) => { setApiKey(event.target.value); setTested(false); }}
                    placeholder={keyConfigured ? "Enter a replacement key" : `Enter ${PROVIDER_LABELS[settings.provider]} key`}
                    autoComplete="off"
                    className="pl-9 pr-11"
                    disabled={!editable || saving}
                    aria-invalid={attempted && !keyConfigured && !apiKey.trim()}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2"
                    onClick={() => setShowKey((value) => !value)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                  >
                    {showKey ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={testConnection} disabled={!editable || testing || (!apiKey.trim() && !keyConfigured)}>
                    {testing ? <Loader2 className="animate-spin" /> : <TestTube2 />} {testing ? "Testing…" : "Test connection"}
                  </Button>
                  {keyConfigured && <Button variant="destructiveOutline" size="sm" onClick={clearKey} disabled={!editable || saving}><Trash2 /> Clear key</Button>}
                  {tested && <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success"><CheckCircle2 className="h-4 w-4" /> Connection verified</span>}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <Label htmlFor="llm-model">OCR model</Label>
                {settings.provider === "lovable" && <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => void loadModels("lovable")} disabled={modelsLoading}>Refresh models</Button>}
              </div>
              <Select value={settings.model} onValueChange={(model) => setSettings((current) => ({ ...current, model }))} disabled={!editable || modelsLoading || !models.length}>
                <SelectTrigger id="llm-model" aria-invalid={attempted && !settings.model}>
                  <SelectValue placeholder={modelsLoading ? "Loading models…" : models.length ? "Choose OCR model" : "Test the connection to load models"} />
                </SelectTrigger>
                <SelectContent>
                  {models.map((model) => <SelectItem key={model.id} value={model.id}>{model.name}<span className="ml-2 text-xs text-muted-foreground">{model.id}</span></SelectItem>)}
                </SelectContent>
              </Select>
              {modelsLoading && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Verifying available vision models…</p>}
              {!modelsLoading && !models.length && <p className="mt-1 flex items-center gap-1.5 text-xs text-warning"><AlertTriangle className="h-3 w-3" /> No verified OCR models loaded.</p>}
            </div>
          </div>
        </section>

        <section className="portal-card rounded-xl border bg-card p-5 shadow-card">
          <div className="portal-header-strip portal-header-inset flex items-start gap-3">
            <div className="rounded-lg bg-gradient-primary p-2.5 text-primary-foreground"><Sparkles className="h-5 w-5" /></div>
            <div>
              <h2 className="font-display text-base font-semibold">Extraction & confidence</h2>
              <p className="mt-1 text-xs text-muted-foreground">Guide extraction and flag uncertain values for review.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <Label htmlFor="extraction-instructions">Additional extraction instructions</Label>
              <Textarea
                id="extraction-instructions"
                value={settings.extraction_instructions}
                onChange={(event) => setSettings((current) => ({ ...current, extraction_instructions: event.target.value }))}
                placeholder="Example: Read transporter names exactly as printed and use the vehicle registration without spaces."
                className="mt-1 min-h-32"
                maxLength={8000}
                disabled={!editable}
              />
              <p className="mt-1 text-xs text-muted-foreground">Exact SAP keys, data types, and “do not guess” rules always remain enforced. {settings.extraction_instructions.length}/8,000</p>
            </div>

            <div>
              <Label htmlFor="confidence-threshold">Low-confidence threshold (%)</Label>
              <Input
                id="confidence-threshold"
                type="number"
                min={0}
                max={100}
                value={Math.round(settings.confidence_threshold * 100)}
                onChange={(event) => setSettings((current) => ({
                  ...current,
                  confidence_threshold: Math.min(1, Math.max(0, Number(event.target.value) / 100)),
                }))}
                className="mt-1 max-w-40"
                disabled={!editable}
              />
              <p className="mt-1 text-xs text-muted-foreground">Fields scoring below this value are marked for review in Create DMR.</p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border bg-muted/30 p-3">
              <div>
                <Label htmlFor="highlight-confidence" className="font-medium">Highlight low-confidence fields</Label>
                <p className="mt-1 text-xs text-muted-foreground">Warnings never change values or block DMR submission.</p>
              </div>
              <Switch
                id="highlight-confidence"
                checked={settings.highlight_low_confidence}
                onCheckedChange={(checked) => setSettings((current) => ({ ...current, highlight_low_confidence: checked }))}
                disabled={!editable}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>For client-server deployment, set the backend’s LLM key-encryption secret before saving a client provider key. Provider keys and uploaded documents are never written to application logs.</p>
      </div>
    </div>
  );
}
