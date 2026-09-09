import { Request, Response, NextFunction } from 'express';
import { auditService } from '../services/audit.service';
import { sendSuccess, sendError } from '../utils/response';
import { auditQuerySchema } from '../utils/validation';

export class AuditController {
  /**
   * GET /api/audit
   * GET /api/audit/logs
   * Query audit logs with cursor pagination, date range filtering, and actor/target search.
   */
  async queryLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = auditQuerySchema.parse(req.query);

      const result = await auditService.queryEvents({
        cursor: validated.cursor,
        limit: validated.limit,
        startDate: validated.startDate,
        endDate: validated.endDate,
        actorDid: validated.actorDid,
        targetDid: validated.targetDid,
        did: validated.did,
        eventType: validated.eventType,
        search: validated.search,
      });

      sendSuccess(res, {
        events: result.events,
        pagination: {
          limit: validated.limit,
          total: result.total,
          nextCursor: result.nextCursor,
          hasMore: result.hasMore,
        },
      });
    } catch (error) {
      next(error);
    }
  }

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
        // If did is not provided, fall back to queryLogs
        return this.queryLogs(req, res, next);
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
