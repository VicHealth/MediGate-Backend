/**
 * MediGate Backend - Authentication Middleware
 *
 * Middleware for verifying JWT tokens and Stellar signatures.
 * Protects routes that require authenticated access.
 */

import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../utils/errors';
import { config } from '../config';

// Extend Express Request to include user context
declare global {
  namespace Express {
    interface Request {
      user?: {
        did: string;
        stellarPublicKey: string;
        role: string;
      };
    }
  }
}

/**
 * Middleware to verify JWT token from Authorization header.
 * This is a scaffold - in production, use a proper JWT library.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }

  const token = authHeader.split(' ')[1];

  try {
    // TODO: Implement proper JWT verification
    // For now, this is a placeholder that decodes the token
    const decoded = Buffer.from(token, 'base64').toString('utf-8');
    const payload = JSON.parse(decoded);

    req.user = {
      did: payload.did,
      stellarPublicKey: payload.stellarPublicKey,
      role: payload.role,
    };

    next();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}

/**
 * Middleware to verify Stellar transaction signature.
 * Used for operations that require on-chain verification.
 */
export function verifyStellarSignature(req: Request, _res: Response, next: NextFunction): void {
  const signature = req.headers['x-stellar-signature'] as string;
  const publicKey = req.headers['x-stellar-public-key'] as string;

  if (!signature || !publicKey) {
    throw new UnauthorizedError('Missing Stellar signature or public key');
  }

  // TODO: Implement actual Stellar signature verification
  // This should verify that the signature was created by the holder of publicKey
  // using the Stellar SDK's verifyTransactionSignature or similar

  next();
}

/**
 * Middleware to restrict access to specific roles.
 */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      throw new UnauthorizedError(
        `Access denied. Required role(s): ${roles.join(', ')}`
      );
    }

    next();
  };
}
