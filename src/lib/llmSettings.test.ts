import { describe, expect, it } from "vitest";
import { DEFAULT_LLM_SETTINGS, lowConfidenceKeys } from "./llmSettings";

describe("LLM confidence review", () => {
  it("flags only scores below the configured threshold", () => {
    expect(lowConfidenceKeys({ vendor: 0.69, plant: 0.7, invoice: 0.95 }, 0.7)).toEqual(["vendor"]);
  });

  it("returns no warnings when highlighting is disabled", () => {
    expect(lowConfidenceKeys({ vendor: 0.1 }, 0.7, false)).toEqual([]);
  });

  it("uses the confirmed available managed model by default", () => {
    expect(DEFAULT_LLM_SETTINGS.provider).toBe("lovable");
    expect(DEFAULT_LLM_SETTINGS.model).toBe("google/gemini-3.8-flash");
  });
});
