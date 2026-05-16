/**
 * MediGate Backend - Auth Controller
 *
 * Handles user registration, login, and SEP-30 social recovery.
 */

import { Request, Response, NextFunction } from 'express';
import { identityService } from '../services/identity.service';
import { sendSuccess, sendError } from '../utils/response';
import { registerSchema, loginSchema } from '../utils/validation';
import { logger } from '../utils/logger';

export class AuthController {
  /**
   * POST /api/auth/register
   * Register a new patient or provider.
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = registerSchema.parse(req.body);

      const user = await identityService.register({
        email: validated.email,
        role: validated.role,
        displayName: validated.displayName,
        stellarPublicKey: req.body.stellarPublicKey || '',
      });

      // TODO: Generate JWT token
      const token = Buffer.from(
        JSON.stringify({ did: user.did, stellarPublicKey: user.stellarPublicKey, role: user.role })
      ).toString('base64');

      sendSuccess(res, {
        user: {
          id: user.id,
          did: user.did,
          email: user.email,
          role: user.role,
          displayName: user.displayName,
        },
        token,
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/login
   * Authenticate a user using Stellar signature verification.
   */
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = loginSchema.parse(req.body);

      const user = await identityService.findByEmail(validated.email);

      // TODO: Verify Stellar signature
      // const isValid = stellarService.verifySignature(
      //   `login:${user.did}:${Date.now()}`,
      //   validated.signature,
      //   user.stellarPublicKey
      // );

      const token = Buffer.from(
        JSON.stringify({ did: user.did, stellarPublicKey: user.stellarPublicKey, role: user.role })
      ).toString('base64');

      sendSuccess(res, {
        user: {
          id: user.id,
          did: user.did,
          email: user.email,
          role: user.role,
          displayName: user.displayName,
        },
        token,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/recover
   * Initiate SEP-30 social recovery.
   */
  async initiateRecovery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = req.body;

      if (!email) {
        sendError(res, 'VALIDATION_ERROR', 'Email is required');
        return;
      }

      const result = await identityService.initiateRecovery(email);

      sendSuccess(res, {
        message: 'Recovery initiated. Check your email for further instructions.',
        recoveryId: result.recoveryId,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/auth/recover/complete
   * Complete SEP-30 social recovery with guardian signatures.
   */
  async completeRecovery(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { recoveryId, newPublicKey } = req.body;

      if (!recoveryId || !newPublicKey) {
        sendError(res, 'VALIDATION_ERROR', 'Recovery ID and new public key are required');
        return;
      }

      await identityService.completeRecovery(recoveryId, newPublicKey);

      sendSuccess(res, {
        message: 'Account recovery completed successfully.',
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
