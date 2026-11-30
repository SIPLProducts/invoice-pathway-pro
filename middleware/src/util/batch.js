"use strict";

/**
 * Build a multipart/mixed $batch body that PATCHes the header and N items
 * inside one atomic changeset.
 *
 * Input:
 *   { gateId, header: {...patch}, items: [{ item_no, ...patch }, ...] }
 *
 * Returns: { body: string, boundary: string }
 */
function buildHeaderItemsBatch({ gateId, header, items = [], headerPath, itemPath }) {
  const batchBoundary = "batch_" + Math.random().toString(36).slice(2);
  const changesetBoundary = "changeset_" + Math.random().toString(36).slice(2);

  const parts = [];
  let cid = 1;

  if (header && Object.keys(header).length) {
    parts.push(buildChangePart(cid++, "PATCH", headerPath(gateId), header));
  }
  for (const item of items) {
    const { item_no: itemNo, ...patch } = item;
    parts.push(buildChangePart(cid++, "PATCH", itemPath(gateId, itemNo), patch));
  }

  const changeset =
    parts.map((p) => `--${changesetBoundary}\r\n${p}`).join("") +
    `--${changesetBoundary}--\r\n`;

  const body =
    `--${batchBoundary}\r\n` +
    `Content-Type: multipart/mixed; boundary=${changesetBoundary}\r\n\r\n` +
    changeset +
    `--${batchBoundary}--\r\n`;

  return { body, boundary: batchBoundary };
}

function buildChangePart(cid, method, url, json) {
  const payload = JSON.stringify(json);
  return (
    `Content-Type: application/http\r\n` +
    `Content-Transfer-Encoding: binary\r\n` +
    `Content-ID: ${cid}\r\n\r\n` +
    `${method} ${url} HTTP/1.1\r\n` +
    `Content-Type: application/json\r\n` +
    `If-Match: *\r\n\r\n` +
    `${payload}\r\n`
  );
}

/**
 * Best-effort parse of a multipart $batch response into an array of JSON bodies
 * in changeset order. Non-JSON parts are returned as raw text.
 */
function parseBatchResponse(raw) {
  if (typeof raw !== "string") raw = String(raw);
  const jsonChunks = [];
  // Find every embedded JSON object body. Each inner part ends with \r\n followed by JSON.
  const regex = /\r\n\r\n(\{[\s\S]*?\})\r\n/g;
  let m;
  while ((m = regex.exec(raw)) !== null) {
    try {
      jsonChunks.push(JSON.parse(m[1]));
    } catch {
      jsonChunks.push({ raw: m[1] });
    }
  }
  return jsonChunks;
}

/**
 * SAP answers a $batch with HTTP 200 even when the changeset failed; the
 * failure is inside as "HTTP/1.1 4xx". Returns SAP's message, or null if all parts succeeded.
 */
function batchFailure(raw, parts = []) {
  const text = typeof raw === "string" ? raw : String(raw || "");
  const bad = text.match(/HTTP\/1\.1\s+([45]\d\d)[^\r\n]*/);
  const errPart = parts.find((p) => p && typeof p === "object" && p.error);
  if (!bad && !errPart) return null;
  const e = errPart && errPart.error;
  const detail = e && Array.isArray(e.details) && e.details.find((d) => d && d.message);
  return (detail && detail.message) || (e && e.message) || (bad ? `SAP batch failed: ${bad[0]}` : "SAP batch failed");
}

module.exports = { buildHeaderItemsBatch, parseBatchResponse, batchFailure };
