import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
  buildExtractionPrompt,
  DEFAULT_LLM_SETTINGS,
  extractionSchema,
  normalizeExtractionResult,
  normalizeLlmSettings,
  parseOcrOutput,
  requireOcrCompletion,
  OcrOutputError,
} from "./llmConfig.ts";

Deno.test("managed OCR default is Gemini 3.8 Flash", () => {
  assertEquals(DEFAULT_LLM_SETTINGS.model, "google/gemini-3.8-flash");
});

Deno.test("OCR rejects incomplete or filtered completion without applying partial rows", () => {
  for (const reason of ["length", "MAX_TOKENS", "max_tokens", "max_output_tokens", "incomplete", "content_filter", "SAFETY"]) {
    assertThrows(() => requireOcrCompletion(reason), OcrOutputError);
  }
  requireOcrCompletion("tool_calls");
  requireOcrCompletion("STOP");
});
Deno.test("OCR rejects malformed JSON and missing item structure", () => {
  for (const input of ["{broken", {}, { header: {}, items: [null] }]) assertThrows(() => parseOcrOutput(input), OcrOutputError);
});
Deno.test("OCR preserves all 47 ordered structured rows", () => {
  const items = Array.from({ length: 47 }, (_, i) => ({ Description: `Printed ${i}`, Quantity: i + 1 }));
  assertEquals(parseOcrOutput(JSON.stringify({ header: {}, items, confidence: {} })).items, items);
  assertEquals(buildExtractionPrompt([], []).includes("Read EVERY page"), true);
});

Deno.test("settings require a threshold between zero and one", () => {
  assertThrows(() => normalizeLlmSettings({ ...DEFAULT_LLM_SETTINGS, confidence_threshold: 1.01 }));
  assertEquals(normalizeLlmSettings({ ...DEFAULT_LLM_SETTINGS, confidence_threshold: 0.8 }).confidence_threshold, 0.8);
});

Deno.test("custom instructions cannot override fixed extraction rules", () => {
  const prompt = buildExtractionPrompt([{ key: "GateId", label: "Gate ID" }], [], "Use printed vendor spelling.");
  assertEquals(prompt.includes("Use the EXACT field keys above."), true);
  assertEquals(prompt.includes("do not guess"), true);
  assertEquals(prompt.includes("Use printed vendor spelling."), true);
});

Deno.test("structured schema requires configured fields and allows nulls", () => {
  const schema = extractionSchema([{ key: "Quantity", type: "number" }], []);
  const header = schema.properties.header as { required: string[]; properties: Record<string, { type: string[] }> };
  assertEquals(header.required, ["Quantity"]);
  assertEquals(header.properties.Quantity.type, ["number", "null"]);
});

Deno.test("extraction normalization clamps confidence and ignores malformed items", () => {
  const result = normalizeExtractionResult({ header: { GateId: "1" }, items: [null, { ItemNo: "10" }], confidence: { GateId: 4 } });
  assertEquals(result.items, [{ ItemNo: "10" }]);
  assertEquals(result.confidence.GateId, 1);
});

Deno.test("OCR instructions separate taxable base, payable totals and missing capture", () => {
  const prompt = buildExtractionPrompt([{ key: "TotalInvoiceValue", type: "number" }, { key: "TotalAmount", type: "number" }], []);
  assertEquals(prompt.includes("BEFORE taxes and charges"), true);
  assertEquals(prompt.includes("never as the base"), true);
  assertEquals(prompt.includes("return null"), true);
  assertEquals(prompt.includes("Never duplicate a document total into item amounts"), true);
});
