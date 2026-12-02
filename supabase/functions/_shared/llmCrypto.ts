const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function encryptionKey(secret: string) {
  if (!secret) throw new Error("LLM key encryption is not configured on the server");
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

/** AES-GCM ciphertext includes a random IV; plaintext and derived fingerprints are never stored. */
export async function encryptLlmKey(plaintext: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await encryptionKey(secret);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(plaintext));
  const packed = new Uint8Array(iv.length + encrypted.byteLength);
  packed.set(iv);
  packed.set(new Uint8Array(encrypted), iv.length);
  return toBase64(packed);
}

export async function decryptLlmKey(ciphertext: string, secret: string) {
  const packed = fromBase64(ciphertext);
  if (packed.length <= 12) throw new Error("Saved LLM credential is invalid");
  const key = await encryptionKey(secret);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: packed.subarray(0, 12) },
    key,
    packed.subarray(12),
  );
  return decoder.decode(decrypted);
}
