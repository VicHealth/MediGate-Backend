/**
 * MediGate Backend - Error Handler Middleware
 *
 * Global error handling middleware for Express.
 * Catches all errors and returns standardized API responses.
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';
import { logger } from '../utils/logger';
import { config } from '../config';

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log the error
  logger.error('Unhandled error', {
    error: err.message,
    stack: config.server.isDev ? err.stack : undefined,
    name: err.name,
  });

  // Handle known application errors
  if (err instanceof AppError) {
    sendError(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    sendError(res, 'VALIDATION_ERROR', 'Request validation failed', 400, err);
    return;
  }

  // Handle JSON parse errors
  if ((err as Error & { type?: string }).type === 'entity.parse.failed') {
    sendError(res, 'INVALID_JSON', 'Invalid JSON in request body', 400);
    return;
  }

  // Default to 500 for unexpected errors
  sendError(
    res,
    'INTERNAL_ERROR',
    config.server.isDev ? err.message : 'An unexpected error occurred',
    500
  );
}
