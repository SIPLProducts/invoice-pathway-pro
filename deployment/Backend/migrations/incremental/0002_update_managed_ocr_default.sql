ALTER TABLE public.llm_settings ALTER COLUMN model SET DEFAULT 'google/gemini-3.8-flash';
UPDATE public.llm_settings
SET model = 'google/gemini-3.8-flash'
WHERE setting_key = 'ocr' AND provider = 'lovable' AND model = 'google/gemini-2.5-flash';