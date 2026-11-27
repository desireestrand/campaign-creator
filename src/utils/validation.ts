import type { ZodError } from "zod";
import type { FieldErrors } from "@/utils/error";

export function getValidatorError(error: ZodError): { errors: FieldErrors } {
  return {
    errors: error.issues.map((issue): [string, string] => [
      issue.path.join(", "),
      issue.message,
    ]),
  };
}
