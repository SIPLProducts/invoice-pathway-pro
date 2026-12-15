import { useBrandLoading } from "@/hooks/useBrandLoading";
import { useWorkspaceEdits } from '@/lib/workspaceEdits';
import { logTag } from "@/lib/sapCallLog";
import { pickRowValue } from "@/hooks/useSapUpdate";
import { getSapTargetHeaders } from "@/lib/sapTarget";
import { useState } from "react";
import { isEditableItemField } from "@/lib/itemEditable";
import type { SapApi, FieldDef } from "@/lib/sapApisStore";
import { resolveProxyUrl, resolveProxySecret, describeFetchError } from "./useSapProxy";
import {
  getSapSessionHeaders,
  markSapSessionActive,
  markSapSessionExpired,
} from "@/lib/sapSession";

export interface ItemUpdateResult {
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
  sapBody?: unknown;
}

export function sanitizeItemRow(
  body: Record<string, unknown>,
  fields: FieldDef[],
  liveRow: Record<string, unknown> = {},
): Record<string, unknown> {
  // Match names ignoring case/underscores: body uses SAP names (VendorName),
  // configured fields use snake_case (vendor_name).
  const nk = (x: string) => x.replace(/_/g, "").toLowerCase();
  const typeByKey = new Map(fields.map((f) => [nk(f.key), f.type] as const));
  const liveByNk = new Map(Object.entries(liveRow).map(([lk, lv]) => [nk(lk), lv] as const));
  const out: Record<string, unknown> = {};
  for (const [k, raw] of Object.entries(body)) {
    if (!isEditableItemField(k)) continue;
    if (raw === null || raw === undefined) continue;
    if (k.startsWith("@") || k === "SAP__Messages") continue;
    // Skip SAP server-managed audit fields when null/empty
    if (k === "last_changed_at" || k === "created_at") {
      if (raw === "" || raw === null) continue;
    }

    const liveVal = k in liveRow ? liveRow[k] : liveByNk.get(nk(k));
    let effectiveType: FieldDef["type"] | undefined = typeByKey.get(nk(k));
    if (typeof liveVal === "number") effectiveType = "number";
    else if (typeof liveVal === "boolean") effectiveType = "boolean";

    if (typeof raw === "string") {
      const v = raw.trim();
      if (v === "") continue;
      if (effectiveType === "number") {
        const n = Number(v);
        if (Number.isNaN(n)) continue;
        out[k] = n;
        continue;
      }
      if (effectiveType === "boolean") {
        out[k] = v === "true" || v === "1";
        continue;
      }
      if (effectiveType === "time") {
        out[k] = /^\d{2}:\d{2}$/.test(v) ? `${v}:00` : v;
        continue;
      }
      out[k] = v;
      continue;
    }
    if (typeof raw === "number") {
      if (Number.isNaN(raw)) continue;
      out[k] = raw;
      continue;
    }
    out[k] = raw;
  }
  return out;
}

function pickSapDetailMessage(sapErr: unknown): string | null {
  if (!sapErr || typeof sapErr !== "object") return null;
  const details = (sapErr as { details?: unknown }).details;
  if (!Array.isArray(details) || details.length === 0) return null;
  const scored = details
    .map((d) => {
      if (!d || typeof d !== "object") return null;
      const message = typeof (d as { message?: unknown }).message === "string"
        ? ((d as { message: string }).message)
        : "";
      const code = typeof (d as { code?: unknown }).code === "string"
        ? ((d as { code: string }).code)
        : "";
      let score = 0;
      if (/Property\s+'/i.test(message)) score += 10;
      if (/invalid value/i.test(message)) score += 5;
      if (/PROPERTY/i.test(code)) score += 4;
      if (/BAD_REQUEST/i.test(code)) score += 2;
      return { message, score };
    })
    .filter((x): x is { message: string; score: number } => !!x && !!x.message);
  if (scored.length === 0) return null;
  scored.sort((a, b) => b.score - a.score);
  return scored[0].message;
}

/**
 * Self-heal an item-update template that targets `/items/...` but is missing
 * the `{item_no}` token. Older Cloud rows or hand-edited configs sometimes
 * drop `{item_no}`, which makes the proxy URL `/api/gate/items/<gate_id>` and
 * the middleware returns 404 (route is `/api/gate/items/:gateId/:itemNo`).
 *
 * Rules:
 * - If template targets an `/items` path and has no `{item_no}` / `{item_id}`
 *   token, append `/{item_no}`.
 * - If template targets `/items` but has no tokens at all, append
 *   `/{gate_id}/{item_no}`.
 */
function normalizeItemTemplate(template: string): string {
  if (!template) return template;
  const isItemPath = /\/items?(\/|$|\?)/i.test(template);
  if (!isItemPath) return template;
  const hasItemToken = /\{item_no\}|\{item[_-]?id\}/i.test(template);
  if (hasItemToken) return template;
  const hasAnyToken = /\{[a-zA-Z0-9_]+\}/.test(template);
  // Strip trailing slash before appending so we don't end up with `//`.
  const base = template.replace(/\/+$/, "");
  if (!hasAnyToken) return `${base}/{gate_id}/{item_no}`;
  return `${base}/{item_no}`;
}

/**
 * Resolve template tokens like `{gate_id}` and `{item_no}` using values from
 * the parent header row first, then falling back to the child item row.
 */
function resolveItemUrl(
  template: string,
  parentRow: Record<string, unknown>,
  childRow: Record<string, unknown>,
): { url: string | null; missing?: string } {
  const tokens = Array.from(template.matchAll(/\{([a-zA-Z0-9_]+)\}/g));
  let url = template;
  for (const t of tokens) {
    const key = t[1];
    let v: unknown = pickRowValue(childRow, key);
    if (v === undefined || v === null || v === "") v = pickRowValue(parentRow, key);
    if (v === undefined || v === null || v === "") {
      return { url: null, missing: key };
    }
    url = url.replace(t[0], encodeURIComponent(String(v)));
  }
  return { url };
}

/**
 * PATCH a single line item via the configured `updateEndpoint` template.
 * The template typically looks like `/api/gate/items/{gate_id}/{item_no}`.
 */
export function useSapItemUpdate(api: SapApi | null | undefined) {
  const [loading, setLoading] = useState(false);
  useBrandLoading(loading, "Updating line item in SAP…", 10);
  useWorkspaceEdits(false, loading);
  const proxyUrl = resolveProxyUrl(api);
  const method = api?.updateMethod ?? "PATCH";
  const template = api?.updateEndpoint ?? "";
  const secret = resolveProxySecret(api);

  const submit = async (
    parentRow: Record<string, unknown>,
    childRow: Record<string, unknown>,
    body: Record<string, unknown>,
  ): Promise<ItemUpdateResult> => {
    if (!proxyUrl) {
      return {
        ok: false,
        error:
          "Middleware URL not set. Open SAP Settings → API Details and set the Node.js Middleware URL.",
      };
    }
    if (!template) {
      return {
        ok: false,
        error:
          "Update Endpoint not configured. Open SAP Settings → API Details and set the Update Endpoint (e.g. /api/gate/items/{gate_id}/{item_no}).",
      };
    }
    const effectiveTemplate = normalizeItemTemplate(template);
    const { url: resolvedPath, missing } = resolveItemUrl(effectiveTemplate, parentRow, childRow);
    if (!resolvedPath) {
      return {
        ok: false,
        error: `Cannot build update URL — missing value for "{${missing}}" in the selected item.`,
      };
    }
    // Defensive guard: if this is an /items endpoint, the resolved path must
    // include the line item number; otherwise the middleware returns 404.
    const itemNoStr =
      childRow.item_no != null && String(childRow.item_no).trim() !== ""
        ? String(childRow.item_no).trim()
        : parentRow.item_no != null
          ? String(parentRow.item_no).trim()
          : "";
    if (
      /\/items?(\/|$|\?)/i.test(effectiveTemplate) &&
      itemNoStr &&
      !resolvedPath.includes(encodeURIComponent(itemNoStr))
    ) {
      return {
        ok: false,
        error:
          "Item update template is missing {item_no} — open SAP Settings → Update DMR Item Based on Gate ID and ItemNo → API Details and set Update Endpoint to /api/gate/items/{gate_id}/{item_no}.",
      };
    }
    setLoading(true);
    try {
      const itemFields = api?.requestItemFields ?? [];
      const payload = sanitizeItemRow(body, itemFields, childRow);
      if (Object.keys(payload).length === 0) {
        return { ok: false, error: "Nothing changed — no fields to send." };
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
        "ngrok-skip-browser-warning": "true",
        ...getSapSessionHeaders(),
          ...getSapTargetHeaders(api),
      };
      if (secret) headers["x-proxy-secret"] = secret;
      Object.assign(headers, logTag(api?.name));

      const res = await fetch(`${proxyUrl}${resolvedPath}`, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : null;
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) markSapSessionExpired();
        const sapErr = (data as { error?: unknown })?.error;
        if ((sapErr as { code?: string })?.code === "sap_auth_redirect") {
          markSapSessionExpired();
        }
        const bestDetail = pickSapDetailMessage(sapErr);
        return {
          ok: false,
          error:
            bestDetail ||
            (sapErr as { message?: string })?.message ||
            (sapErr as { code?: string })?.code ||
            `HTTP ${res.status}`,
          sapBody: data,
        };
      }
      markSapSessionActive();
      return { ok: true, data: data as Record<string, unknown> };
    } catch (e) {
      return { ok: false, error: describeFetchError(e, proxyUrl) };
    } finally {
      setLoading(false);
    }
  };

  return {
    submit,
    loading,
    proxyConfigured: Boolean(proxyUrl),
    proxyUrl,
    updateConfigured: Boolean(template),
  };
}
