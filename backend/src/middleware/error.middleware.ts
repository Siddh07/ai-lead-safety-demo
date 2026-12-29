import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../domain/schemas";

export function createErrorMiddleware(nodeEnv: string) {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Input validation failed.",
          details: err.issues,
        },
      });
      return;
    }

    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Uploaded image exceeds maximum allowed file size."
          : err.message;
      res.status(400).json({
        error: {
          code: "UPLOAD_ERROR",
          message,
        },
      });
      return;
    }

    const msg =
      nodeEnv === "production"
        ? "An unexpected server error occurred."
        : err instanceof Error
        ? err.message
        : "Unexpected error";

    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: msg,
      },
    });
  };
}
