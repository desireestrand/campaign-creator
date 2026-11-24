import { Prisma } from "@prisma/client";

export class AppError extends Error {
  constructor(statusCode, code, message, errors = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
  }
}

export function badRequest(message, code = "BAD_REQUEST", errors = null) {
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

export function conflict(message, code = "CONFLICT") {
  return new AppError(409, code, message);
}

export function isUniqueConstraintOn(error, field) {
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

export async function parseErrorResponse(response, defaultMessage) {
  try {
    const data = await response.json();
    if (!data) return defaultMessage;

    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const formattedErrors = data.errors
        .map((error) => {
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
