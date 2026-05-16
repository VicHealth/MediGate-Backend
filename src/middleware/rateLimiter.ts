/**
 * MediGate Backend - Rate Limiter Middleware
 *
 * Configurable rate limiting for API endpoints.
 * Uses express-rate-limit to prevent abuse.
 */

import rateLimit from 'express-rate-limit';
import { config } from '../config';

/**
 * General API rate limiter.
 */
export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    },
    timestamp: Date.now(),
  },
});

/**
 * Strict rate limiter for authentication endpoints.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later',
    },
    timestamp: Date.now(),
  },
});

/**
 * Strict rate limiter for Break-Glass emergency endpoints.
 */
export const breakGlassRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 attempts per hour
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many Break-Glass attempts, please try again later',
    },
    timestamp: Date.now(),
  },
});
