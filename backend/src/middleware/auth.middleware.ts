import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../domain/schemas";
import { PublicUser } from "../domain/types";

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

export function createAuthMiddleware(jwtSecret: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Authentication token is required.")
      );
    }

    const token = authHeader.slice("Bearer ".length).trim();
    try {
      const payload = jwt.verify(token, jwtSecret) as JwtPayload;
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        name: payload.email,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      next();
    } catch {
      next(new AppError(401, "INVALID_TOKEN", "Invalid or expired token."));
    }
  };
}
