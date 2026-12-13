import { Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { AppError } from '../errors.ts';

export function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      const first = err.issues[0];
      throw new AppError(
        first?.message || 'Please check your input fields.',
        400,
        'VALIDATION_ERROR'
      );
    }
    throw err;
  }
}

export function handleRouteError(res: Response, err: unknown) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
  }
  const message =
    err instanceof Error ? err.message : 'An unexpected server error occurred.';
  return res.status(500).json({
    error: message,
    code: 'INTERNAL_ERROR',
  });
}
