REVOKE UPDATE ON public.llm_settings FROM authenticated;
DROP POLICY IF EXISTS llm_settings_update ON public.llm_settings;