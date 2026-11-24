import { NextResponse } from "next/server";
import { AppError } from "./error";

export function handleRouteError(req, error, fallbackMessage) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        ...(error.errors ? { errors: error.errors } : {}),
      },
      { status: error.statusCode },
    );
  }

  console.error(`Unexpected error in ${req.method} ${req.url}:`, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
