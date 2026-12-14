DELETE FROM public.sap_api_configs WHERE lower(btrim(name)) IN ('zui_gate_service', 'zmrb_inward_inspection');
ALTER TABLE public.sap_api_configs ADD CONSTRAINT sap_api_configs_retired_names CHECK (lower(btrim(name)) NOT IN ('zui_gate_service', 'zmrb_inward_inspection'));
NOTIFY pgrst, 'reload schema';