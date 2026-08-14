/**
 * MediGate Backend - Keys Controller
 *
 * Handles access key granting, revocation, and listing.
 */

import { Request, Response, NextFunction } from 'express';
import { accessKeyService } from '../services/access-key.service';
import { auditService } from '../services/audit.service';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { grantAccessSchema, revokeAccessSchema } from '../utils/validation';

export class KeysController {
  /**
   * POST /api/keys/grant
   * Grant a new time-bound access key to a provider.
   */
  async grantAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = grantAccessSchema.parse(req.body);

      const accessKey = await accessKeyService.grantAccess(validated);

      // Record audit event
      await auditService.recordEvent({
        eventType: 'key_granted',
        actorDid: validated.patientDid,
        targetDid: validated.providerDid,
        metadata: {
          keyId: accessKey.id,
          permissionMask: validated.permissionMask,
          ttl: validated.ttl,
        },
      });

      sendSuccess(res, accessKey, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/keys/revoke
   * Revoke an active access key.
   */
  async revokeAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = revokeAccessSchema.parse(req.body);

      const accessKey = await accessKeyService.revokeAccess(
        validated.keyId,
        validated.patientDid
      );

      // Record audit event
      await auditService.recordEvent({
        eventType: 'key_revoked',
        actorDid: validated.patientDid,
        targetDid: accessKey.providerDid,
        metadata: { keyId: validated.keyId },
      });

      sendSuccess(res, accessKey);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/keys/active?did=:did&role=patient|provider
   * List active keys for a patient or provider.
   */
  async getActiveKeys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { did, role } = req.query;

      if (!did || !role) {
        sendError(res, 'VALIDATION_ERROR', 'DID and role query parameters are required');
        return;
      }

      let keys;
      if (role === 'patient') {
        keys = await accessKeyService.getPatientActiveKeys(did as string);
      } else if (role === 'provider') {
        keys = await accessKeyService.getProviderActiveKeys(did as string);
      } else {
        sendError(res, 'VALIDATION_ERROR', 'Role must be "patient" or "provider"');
        return;
      }

      sendSuccess(res, keys);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/keys/:id
   * Get details of a specific access key.
   */
  async getKeyById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const key = await accessKeyService.getById(String(id));
      sendSuccess(res, key);
    } catch (error) {
      next(error);
    }
  }
}

export const keysController = new KeysController();
