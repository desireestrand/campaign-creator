import { Prisma } from "@prisma/client";

export type FieldErrors = [string, string][];

/** Error code NextAuth passes back to signIn() when too many logins have failed. */
export const LOGIN_RATE_LIMITED = "LOGIN_RATE_LIMITED";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly errors: FieldErrors | null;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    errors: FieldErrors | null = null,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export function badRequest(
  message: string,
  code = "BAD_REQUEST",
  errors: FieldErrors | null = null,
) {
  return new AppError(400, code, message, errors);
}

export function unauthorized(
  message = "Du måste vara inloggad",
  code = "UNAUTHORIZED",
) {
  return new AppError(401, code, message);
}

export function forbidden(message = "Åtkomst nekad", code = "FORBIDDEN") {
  return new AppError(403, code, message);
}

export function notFound(message = "Hittades inte", code = "NOT_FOUND") {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = "CONFLICT") {
  return new AppError(409, code, message);
}

export function isUniqueConstraintOn(error: unknown, field: string) {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return false;
  }
  const target = error.meta?.target;
  const targets = Array.isArray(target) ? target : [target];
  return targets.some(
    (value) =>
      typeof value === "string" &&
      value.toLowerCase().includes(field.toLowerCase()),
  );
}

export async function parseErrorResponse(
  response: Response,
  defaultMessage: string,
): Promise<string> {
  try {
    const data = await response.json();
    if (!data) return defaultMessage;

    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const formattedErrors = data.errors
        .map((error: unknown) => {
          if (Array.isArray(error) && error.length >= 2) {
            return typeof error[1] === "string" ? error[1] : null;
          }
          if (typeof error === "string") return error;
          return null;
        })
        .filter(Boolean);

      if (formattedErrors.length > 0) {
        return formattedErrors.join(", ");
      }
    }

    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }

    if (typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  } catch {}

  return defaultMessage;
}
