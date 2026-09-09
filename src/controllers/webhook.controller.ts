/**
 * MediGate Backend - Webhook Controller
 *
 * Handles registration and management of hospital and patient webhook notification endpoints.
 */

import { Request, Response, NextFunction } from 'express';
import { webhookService } from '../services/webhook.service';
import { registerWebhookSchema } from '../utils/validation';
import { sendSuccess, sendError } from '../utils/response';

export class WebhookController {
  /**
   * POST /api/webhooks/register
   * Register a new webhook endpoint for patient access notifications.
   */
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = registerWebhookSchema.parse(req.body);

      const subscription = await webhookService.registerWebhook({
        patientDid: validated.patientDid,
        url: validated.url,
        secret: validated.secret,
        eventTypes: validated.eventTypes,
      });

      sendSuccess(res, subscription, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/webhooks?patientDid=:did
   * List webhook subscriptions for a patient or all.
   */
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patientDid } = req.query;

      if (patientDid) {
        const subs = await webhookService.getWebhooksByPatient(patientDid as string);
        sendSuccess(res, subs);
      } else {
        const subs = await webhookService.listAll();
        sendSuccess(res, subs);
      }
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/webhooks/:id
   * Remove a webhook subscription.
   */
  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      await webhookService.removeWebhook(String(id));
      sendSuccess(res, { message: 'Webhook subscription successfully removed', id });
    } catch (error) {
      next(error);
    }
  }
}

export const webhookController = new WebhookController();
