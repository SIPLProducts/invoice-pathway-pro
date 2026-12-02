import { assertEquals, assertNotEquals } from "jsr:@std/assert";
import { decryptLlmKey, encryptLlmKey } from "./llmCrypto.ts";

Deno.test("provider keys round-trip without storing plaintext", async () => {
  const secret = "test-only-encryption-secret";
  const plaintext = "test-only-provider-key";
  const first = await encryptLlmKey(plaintext, secret);
  const second = await encryptLlmKey(plaintext, secret);
  assertNotEquals(first, second);
  assertEquals(first.includes(plaintext), false);
  assertEquals(await decryptLlmKey(first, secret), plaintext);
  assertEquals(await decryptLlmKey(second, secret), plaintext);
});
