import type { ApiErrorEnvelope } from "@/lib/api/contracts"

// Error code of a failed BFF answer: the envelope's `error`, "429" for the throttler body
// (no domain code), or null for a network failure or an unreadable body.
export async function readErrorCode(res: Response | null): Promise<string | null> {
  if (!res) return null
  if (res.status === 429) return "429"
  try {
    const body = (await res.json()) as Partial<ApiErrorEnvelope>
    return typeof body.error === "string" ? body.error : null
  } catch {
    return null
  }
}
