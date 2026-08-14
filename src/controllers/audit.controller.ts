/**
 * MediGate Backend - Audit Controller
 *
 * Handles retrieval of access audit trail events.
 */

import { Request, Response, NextFunction } from 'express';
import { auditService } from '../services/audit.service';
import { sendSuccess, sendError } from '../utils/response';

export class AuditController {
  /**
   * GET /api/audit/logs?did=:did&page=1&limit=50
   * Get audit logs for a specific DID.
   */
  async getLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { did } = req.query;
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);

      if (!did) {
        sendError(res, 'VALIDATION_ERROR', 'DID query parameter is required');
        return;
      }

      const offset = (page - 1) * limit;
      const result = await auditService.getEventsForDid(did as string, {
        limit,
        offset,
      });

      sendSuccess(res, {
        events: result.events,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/audit/logs/all?page=1&limit=50
   * Get all audit logs (admin).
   */
  async getAllLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = (page - 1) * limit;

      const result = await auditService.getAllEvents({ limit, offset });

      sendSuccess(res, {
        events: result.events,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/audit/verify/:eventId
   * Verify that an audit event exists on-chain.
   */
  async verifyEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { eventId } = req.params;
      const isVerified = await auditService.verifyOnChain(String(eventId));

      sendSuccess(res, {
        eventId,
        verified: isVerified,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const auditController = new AuditController();
