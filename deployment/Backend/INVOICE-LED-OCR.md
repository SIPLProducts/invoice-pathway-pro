# Invoice-led OCR rollout

Deploy the rebuilt frontend dist bundle to Quality and Production. No database migration or middleware change is required.

Replace these files in each environment's existing function runner, preserving its configuration and secrets:
- functions/ocr-invoice/index.ts
- functions/_shared/llmConfig.ts
- functions/_shared/llmManaged.ts
- functions/_shared/llmProviders.ts
- functions/_shared/ai-gateway/models.d.ts and models.d.cts

Keep the existing functions/_shared/llmCrypto.ts. The managed SDK dependency is updated to 0.4.1 in package.json; self-hosted runners must resolve the same SDK version and regenerated model declarations. Restart/redeploy the existing function runner using that environment's normal deployment procedure. Do not copy Production secrets or replace Quality's database/storage volumes.

Client-owned providers need the environment's LLM_KEY_ENCRYPTION_KEY and provider credential saved through Admin Module → OCR LLM Settings. If restored ciphertext cannot decrypt with Quality's key, re-save the credential on Quality; never expose it in frontend files or logs. Managed AI requires its existing server connection, not a browser key.

After rollout, confirm that the invoice's rows alone appear, matching material code or a unique normalized exact description within the selected PO. An ambiguous match remains visible and blocks Save until resolved. Invoice quantities/amounts remain intact; UOM and PO limits come from the uniquely matched PO row. Explicitly verify repeated Enter preserves reviewed rows.

On an OCR failure, record the returned requestId and read the matching `ocr-invoice failure` log entry. It contains stage/provider/category/status, not invoice bytes or keys. The code does not automatically replay failed inference requests. A first-attempt failure followed by success is not diagnosed by that pattern alone.

Verified here with simulated responses: 47 invoice lines against 96 PO rows in DMR/DSR/DER; code and description matching; quantities, values, UOM, repeated Enter; failed extraction preserves upload and explicit retry succeeds; no SAP writes.

Still required: the complete original 47-row invoice and authorization for a real provider test; redacted Quality and Production failed-request function logs; operator verification after deployment. The cleaned 15-row PDF cannot establish full-document extraction correctness.
