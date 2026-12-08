- Keep receipt type/history app-only and failure-isolated after successful SAP actions; never send worklist metadata in SAP payloads.
- Resolve saved DMR header presentation through a pure, ambiguity-safe alias model shared by Change and Display; keep update eligibility limited to configured fields and preserve actual SAP keys so matching layouts cannot invent write contracts.
- Keep approvals separate from SAP statuses and use snapshot sequences with atomic, server-authorized actions; why: stale decisions, plant membership and current-role eligibility must be checked where users cannot bypass them.
- Reserve GRN/SES posting atomically before the existing transport; prepared payloads stay exact, uncertain requests never auto-retry, and automatic dispatch runs in the approval panel after final approval; why: prevent cross-user duplicate writes without changing middleware contracts.

- Reuse final-approved automatic GRN preparation with server-authorized idempotent reservations and shared receipt-change notifications; why: row approvals must produce documents without duplicate writes or manual reloads.
- Reprint GRN through read-only configured SAP document lookup and reference/year-matched successful requests; why: printing must not replay writes or invent document identifiers and quantities.
- Verify cancelled GRNs through server-fetched configured SAP reversals and a service-only atomic transition; preserve prior requests and require a new approval round for automatic reposting so cancellation cannot silently dispatch a write.
