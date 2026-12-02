import { assertEquals, assertThrows } from "jsr:@std/assert";
import {
  buildExtractionPrompt,
  DEFAULT_LLM_SETTINGS,
  extractionSchema,
  normalizeExtractionResult,
  normalizeLlmSettings,
} from "./llmConfig.ts";

Deno.test("managed OCR default is Gemini 3.8 Flash", () => {
  assertEquals(DEFAULT_LLM_SETTINGS.model, "google/gemini-3.8-flash");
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
