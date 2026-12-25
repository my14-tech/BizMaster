import { NextFunction, Request, Response } from 'express';
import { JsonWebTokenError } from 'jsonwebtoken';
import { ZodError } from 'zod';

export function getErrorStatus(error: unknown): number {
  if (error instanceof ZodError) return 400;
  if (error instanceof JsonWebTokenError) return 401;

  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    return (error as { status: number }).status;
  }

  return 500;
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  const status = getErrorStatus(error);

  if (error instanceof ZodError) {
    return res.status(status).json({
      success: false,
      message: 'Validation failed',
      errors: error.flatten(),
    });
  }

  const message =
    error instanceof JsonWebTokenError
      ? 'Invalid or expired authentication token'
      : process.env.NODE_ENV === 'production' && status === 500
        ? 'An unexpected server error occurred'
        : error instanceof Error
          ? error.message
          : 'An unexpected server error occurred';

  return res.status(status).json({ success: false, message });
}
