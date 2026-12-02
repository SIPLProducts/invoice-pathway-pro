# Admin Module and LLM Settings

## Navigation
- Add a collapsible **Admin Module** group containing **SAP Module**, **User Management**, and **LLM Settings**.
- Keep the existing SAP **API Settings** and **Sync Monitor** screens available beneath SAP Module; keep User Management’s Users, Roles, and Screen Permissions tabs unchanged.
- Preserve permission-based menu visibility, active-screen highlighting, breadcrumbs, and mobile menu behavior.

## LLM Settings screen
- Add **Admin Module → LLM Settings** at `/admin/llm-settings` with the application’s existing polished cards, bottom-only fields, and radiant Save action.
- Provide an OCR model selector using verified vision-capable models available through **Lovable AI Gateway**, retaining `google/gemini-2.5-flash` as the current default. No API-key field is needed.
- Allow administrators to add custom OCR extraction instructions; fixed rules for exact SAP field keys, structured output, dates, numbers, and “do not guess” remain mandatory.
- Add a confidence threshold and a toggle for low-confidence highlighting, with validation, Save, and Reset to defaults actions.

## OCR behavior
- Make the OCR backend load the saved model and instructions securely on each extraction while preserving the existing structured header/line-item response.
- Carry field confidence into Create DMR and clearly highlight fields below the configured threshold for review. Warnings will not alter extracted values or block DMR saving/submission.
- Keep uploaded documents and extracted values out of application logs.

## Access and technical details
- Add a singleton OCR settings record with `updated_at`/audit information, explicit grants, and row-level security: viewing requires LLM Settings view permission and changes require edit permission; the OCR backend reads it only after validating the caller.
- Add an `llm_settings` entry to Screen Permissions. The master administrator retains full access; other roles start without LLM Settings access and can be granted it through the existing permissions screen.
- Add in-code signed-in user validation to the OCR function, validate settings and extraction requests server-side, and use the Lovable AI Gateway SDK for model calls. Existing SAP APIs, payloads, and SAP write behavior remain unchanged.

## Verification
- Add focused tests for settings validation, confidence threshold behavior, prompt construction, and permission defaults.
- Verify model/instruction save-and-reload, low-confidence review highlighting, denied access for unauthorized roles, and OCR behavior with intercepted responses rather than live SAP writes.
- Check desktop/mobile navigation and screens in light/dark themes, run the relevant tests, and confirm the preview build is clean.
