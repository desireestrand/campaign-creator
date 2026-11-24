import type { z } from "zod";
import { badRequest } from "@/utils/error";
import { getValidatorError } from "@/utils/validation";

export async function validateJsonBody<S extends z.ZodType>(
  req: Request,
  schema: S,
): Promise<z.output<S>> {
  if (!req.headers.get("content-type")?.includes("application/json")) {
    throw badRequest(
      "Content-Type måste vara application/json",
      "INVALID_CONTENT_TYPE",
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw badRequest("Ogiltig JSON i förfrågan", "INVALID_JSON");
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    const { errors } = getValidatorError(result.error);
    throw badRequest(
      errors[0]?.[1] || "Valideringen misslyckades",
      "VALIDATION_ERROR",
      errors,
    );
  }

  return result.data;
}
