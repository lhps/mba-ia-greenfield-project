// Post-login return target (per phase-06-social-interactions-frontend/TD-03): only a
// same-origin relative path survives. `//host` and `/\host` are protocol-relative to
// browsers, and control characters are stripped by URL parsers (`/\t/host` → `//host`),
// so any of them — or any backslash — rejects the value.
const UNSAFE_CHARACTERS = /[\u0000-\u001F\u007F\\]/;

export function safeNext(value: string | string[] | null | undefined): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (UNSAFE_CHARACTERS.test(value)) return null;
  return value;
}
