import type { ApiErrorEnvelope } from "@/lib/api/contracts";

export function errorEnvelope(
  statusCode: number,
  error: string,
  message: string
): ApiErrorEnvelope {
  return { statusCode, error, message, code: null };
}

export const unauthorizedEnvelope = () =>
  errorEnvelope(401, "UNAUTHORIZED", "Missing or invalid access token");

export const validationEnvelope = (message = "Validation failed") =>
  errorEnvelope(400, "VALIDATION_ERROR", message);
