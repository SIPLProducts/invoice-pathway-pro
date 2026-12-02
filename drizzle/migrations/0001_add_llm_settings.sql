CREATE TABLE public.llm_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE DEFAULT 'ocr',
  provider text NOT NULL DEFAULT 'lovable',
  model text NOT NULL DEFAULT 'google/gemini-2.5-flash',
  extraction_instructions text NOT NULL DEFAULT '',
  confidence_threshold numeric NOT NULL DEFAULT 0.70,
  highlight_low_confidence boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  CONSTRAINT llm_settings_key_check CHECK (setting_key = 'ocr'),
  CONSTRAINT llm_settings_provider_check CHECK (provider IN ('lovable', 'google', 'openai', 'anthropic')),
  CONSTRAINT llm_settings_model_check CHECK (length(trim(model)) > 0),
  CONSTRAINT llm_settings_confidence_check CHECK (confidence_threshold >= 0 AND confidence_threshold <= 1)
);
GRANT SELECT, UPDATE ON public.llm_settings TO authenticated;
GRANT ALL ON public.llm_settings TO service_role;
ALTER TABLE public.llm_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY llm_settings_select ON public.llm_settings FOR SELECT TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'llm_settings', 'view')));
CREATE POLICY llm_settings_update ON public.llm_settings FOR UPDATE TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'llm_settings', 'edit')))
  WITH CHECK ((select public.has_permission((select auth.uid()), 'llm_settings', 'edit')));

CREATE TABLE public.llm_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_id uuid NOT NULL REFERENCES public.llm_settings(id) ON DELETE CASCADE,
  provider text NOT NULL,
  encrypted_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (setting_id, provider),
  CONSTRAINT llm_credentials_provider_check CHECK (provider IN ('google', 'openai', 'anthropic'))
);
GRANT ALL ON public.llm_credentials TO service_role;
ALTER TABLE public.llm_credentials ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_llm_settings_updated BEFORE UPDATE ON public.llm_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_llm_credentials_updated BEFORE UPDATE ON public.llm_credentials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.llm_settings (setting_key) VALUES ('ocr');

INSERT INTO public.screens (key, name, route, sort_order)
VALUES ('llm_settings', 'LLM Settings', '/admin/llm-settings', 12)
ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name, route = EXCLUDED.route, sort_order = EXCLUDED.sort_order;

INSERT INTO public.screen_permissions (role_id, screen_id, can_view, can_create, can_edit, can_delete, can_approve)
SELECT r.id, s.id, r.is_master, false, r.is_master, false, false
FROM public.roles r CROSS JOIN public.screens s
WHERE s.key = 'llm_settings'
ON CONFLICT (role_id, screen_id) DO NOTHING;