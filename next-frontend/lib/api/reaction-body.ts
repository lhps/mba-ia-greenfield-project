import { NextResponse } from "next/server";

import type { ApiErrorEnvelope, ReactionValue, SetReactionDto } from "@/lib/api/contracts";

const REACTION_VALUES: readonly ReactionValue[] = ["like", "dislike"];

function isSetReactionDto(body: unknown): body is SetReactionDto {
  if (typeof body !== "object" || body === null) return false;
  const { value } = body as { value?: unknown };
  return REACTION_VALUES.includes(value as ReactionValue);
}

// Reads a reaction PUT body, keeping only `value`. null = not JSON or not like/dislike.
export async function readReactionBody(request: Request): Promise<SetReactionDto | null> {
  try {
    const body: unknown = await request.json();
    return isSetReactionDto(body) ? { value: body.value } : null;
  } catch {
    return null;
  }
}

// Local 400 for a reaction body that cannot be forwarded.
export function invalidReactionResponse() {
  return NextResponse.json<ApiErrorEnvelope>(
    {
      statusCode: 400,
      error: "VALIDATION_ERROR",
      message: "value must be like or dislike",
      code: null,
    },
    { status: 400 }
  );
}
