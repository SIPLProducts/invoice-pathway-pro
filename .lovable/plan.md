# Admin Module and LLM Settings

## Navigation
- Add a collapsible **Admin Module** group containing **SAP Module**, **User Management**, and **LLM Settings**.
- Keep the existing SAP **API Settings** and **Sync Monitor** screens available beneath SAP Module; keep User Management’s Users, Roles, and Screen Permissions tabs unchanged.
- Preserve permission-based menu visibility, active-screen highlighting, breadcrumbs, and mobile menu behavior.

## LLM Settings screen
- Add **Admin Module → LLM Settings** at `/admin/llm-settings` with the application’s existing polished cards, bottom-only fields, and radiant Save action.
- Provide **Lovable AI**, **Google**, **OpenAI**, and **Anthropic** provider choices. Lovable AI uses the managed project connection; the other choices use the client’s own provider key.
- Make the OCR model selector respond to the chosen provider, loading only verified vision-capable models available to that connection. Retain `google/gemini-2.5-flash` as the current Lovable AI default.
- Show a key field only for a client-owned provider, with Test Connection, Save, Replace Key, and Clear Key actions. Display only a masked configured/not-configured state after saving—never return the saved key to the browser.
- Allow administrators to add custom OCR extraction instructions; fixed rules for exact SAP field keys, structured output, dates, numbers, and “do not guess” remain mandatory.
- Add a confidence threshold and a toggle for low-confidence highlighting, with validation and Reset to defaults.

## OCR behavior
- Make the OCR backend load the selected provider, model, credentials, and instructions securely on each extraction while preserving the existing structured header/line-item response.
- Use Lovable AI Gateway for the managed option and the selected provider’s server-side API for a client-owned key; no provider key enters browser storage or application logs.
- Carry field confidence into Create DMR and clearly highlight fields below the configured threshold for review. Warnings will not alter extracted values or block DMR saving/submission.
- Keep uploaded documents and extracted values out of application logs.

## Access and technical details
- Add a singleton OCR settings record for non-secret configuration with `updated_at`/audit information, explicit grants, and row-level security: viewing requires LLM Settings view permission and changes require edit permission.
- Store a client key separately as server-encrypted ciphertext in a service-only credential table, using a server-held encryption secret. Never store the plaintext key in the database, browser storage, or source code; include the encryption-secret setting in self-hosted deployment configuration.
- Add a secured settings backend for provider/model discovery, connection tests, key replacement/removal, and sanitized settings responses. Validate the signed-in user and LLM Settings permission for every administration action.
- Add an `llm_settings` entry to Screen Permissions. The master administrator retains full access; other roles start without LLM Settings access and can be granted it through the existing permissions screen.
- Add in-code signed-in user validation to the OCR function and validate settings and extraction requests server-side. Use the Lovable AI Gateway SDK for managed calls and provider-specific server integrations for client-owned connections. Existing SAP APIs, payloads, and SAP write behavior remain unchanged.

## Verification
- Add focused tests for provider/model validation, credential redaction and encryption handling, confidence thresholds, prompt construction, and permission defaults.
- Verify provider switching, dynamic model loading, key save/replace/clear without key readback, connection-test outcomes, settings reload, low-confidence highlighting, and denied access for unauthorized roles.
- Exercise managed and client-owned OCR routing with intercepted provider responses rather than exposing a real key or making live SAP writes; check both Lovable Cloud and self-hosted configuration paths.
- Check desktop/mobile navigation and screens in light/dark themes, run the relevant tests, and confirm the preview build is clean.
