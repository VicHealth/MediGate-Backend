/**
 * MediGate Backend - Emergency Controller
 *
 * Handles Break-Glass emergency protocol operations.
 * Allows authorized emergency responders to access critical patient data.
 */

import { Request, Response, NextFunction } from 'express';
import { breakGlassService } from '../services/break-glass.service';
import { auditService } from '../services/audit.service';
import { sendSuccess, sendError } from '../utils/response';
import {
  breakGlassSchema,
  approveBreakGlassSchema,
  escalateBreakGlassSchema,
} from '../utils/validation';

export class EmergencyController {
  /**
   * POST /api/emergency/break-glass
   * Initiate a Break-Glass emergency request.
   */
  async initiateBreakGlass(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = breakGlassSchema.parse(req.body);

      const request = await breakGlassService.initiateRequest({
        patientDid: validated.patientDid,
        requesterDid: validated.requesterDid,
        hospitalDid: validated.hospitalDid,
        reason: validated.reason,
      });

      // Record audit event
      await auditService.recordEvent({
        eventType: 'break_glass_initiated',
        actorDid: validated.requesterDid,
        targetDid: validated.patientDid,
        metadata: {
          requestId: request.id,
          hospitalDid: validated.hospitalDid,
          reason: validated.reason,
        },
      });

      sendSuccess(res, request, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/emergency/break-glass/resolve
   * Approve or deny a Break-Glass request (guardian action).
   */
  async resolveBreakGlass(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = approveBreakGlassSchema.parse(req.body);

      const request = await breakGlassService.resolveRequest(
        validated.requestId,
        validated.guardianDid,
        validated.approve
      );

      // Record audit event
      await auditService.recordEvent({
        eventType: 'break_glass_resolved',
        actorDid: validated.guardianDid,
        targetDid: request.patientDid,
        metadata: {
          requestId: validated.requestId,
          status: request.status,
        },
      });

      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/emergency/break-glass/:id
   * Get details of a specific Break-Glass request.
   */
  async getBreakGlassRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const request = await breakGlassService.getById(String(id));
      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/emergency/break-glass/pending
   * Get all pending Break-Glass requests.
   */
  async getPendingRequests(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requests = await breakGlassService.getPendingRequests();
      sendSuccess(res, requests);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/emergency/break-glass/escalate
   * Escalate an emergency break-glass request with verified doctor NPI and cryptographic signing.
   */
  async escalateBreakGlass(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = escalateBreakGlassSchema.parse(req.body);

      const result = await breakGlassService.escalateHighRiskRequest({
        requestId: validated.requestId,
        requesterDid: validated.requesterDid,
        npi: validated.npi,
        stateLicense: validated.stateLicense,
        clinicalCosignerDid: validated.clinicalCosignerDid,
      });

      // Record audit event
      await auditService.recordEvent({
        eventType: 'break_glass_escalated',
        actorDid: validated.requesterDid,
        targetDid: result.request.patientDid,
        metadata: {
          requestId: validated.requestId,
          npi: validated.npi,
          isHighRisk: true,
          authToken: result.authToken,
        },
      });

      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}

export const emergencyController = new EmergencyController();
