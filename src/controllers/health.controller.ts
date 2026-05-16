/**
 * MediGate Backend - Health Controller
 *
 * Health check and status endpoints for monitoring.
 */

import { Request, Response } from 'express';
import { sendSuccess } from '../utils/response';
import { config } from '../config';
import { stellarService } from '../services/stellar.service';

export class HealthController {
  /**
   * GET /health
   * Basic health check endpoint.
   */
  async check(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, {
      status: 'healthy',
      service: 'medigate-backend',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  }

  /**
   * GET /health/ready
   * Readiness check - verifies all dependencies are available.
   */
  async readiness(_req: Request, res: Response): Promise<void> {
    const checks = {
      stellar: await stellarService.checkContractHealth(
        config.contracts.identityRegistry || 'placeholder'
      ),
      // In production, also check:
      // database: await db.healthCheck(),
      // storage: await storageService.healthCheck(),
    };

    const allHealthy = Object.values(checks).every(Boolean);

    sendSuccess(res, {
      status: allHealthy ? 'ready' : 'not_ready',
      checks,
    });
  }
}

export const healthController = new HealthController();
