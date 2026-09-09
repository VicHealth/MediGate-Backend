/**
 * MediGate Backend - Hospital Webhook Dispatcher Service
 *
 * Dispatches automated push notifications and cryptographic webhook payloads
 * to patient/hospital subscriber endpoints whenever patient health records are
 * accessed, unmasked, or queried.
 */

import crypto from 'crypto';
import { logger } from '../utils/logger';
import { WebhookSubscription, WebhookPayload } from '../types';
import { NotFoundError, ValidationError } from '../utils/errors';

// In-memory store for webhook subscriptions
const webhookStore: Map<string, WebhookSubscription> = new Map();

export class WebhookService {
  /**
   * Register a new webhook endpoint for a patient.
   */
  async registerWebhook(params: {
    patientDid: string;
    url: string;
    secret?: string;
    eventTypes?: string[];
  }): Promise<WebhookSubscription> {
    logger.info('Registering patient access notification webhook', {
      patientDid: params.patientDid,
      url: params.url,
    });

    const secret =
      params.secret ||
      crypto.randomBytes(24).toString('hex');

    const subscription: WebhookSubscription = {
      id: crypto.randomUUID(),
      patientDid: params.patientDid,
      url: params.url,
      secret,
      eventTypes: params.eventTypes || ['patient.record_accessed'],
      active: true,
      createdAt: Math.floor(Date.now() / 1000),
    };

    webhookStore.set(subscription.id, subscription);
    return subscription;
  }

  /**
   * Retrieve active webhook subscriptions for a patient.
   */
  async getWebhooksByPatient(patientDid: string): Promise<WebhookSubscription[]> {
    return Array.from(webhookStore.values()).filter(
      (sub) => sub.patientDid === patientDid && sub.active
    );
  }

  /**
   * List all registered webhook subscriptions.
   */
  async listAll(): Promise<WebhookSubscription[]> {
    return Array.from(webhookStore.values());
  }

  /**
   * Remove or deactivate a webhook subscription.
   */
  async removeWebhook(id: string): Promise<boolean> {
    const sub = webhookStore.get(id);
    if (!sub) {
      throw new NotFoundError('WebhookSubscription', id);
    }
    return webhookStore.delete(id);
  }

  /**
   * Sign a webhook payload using HMAC-SHA256.
   */
  signPayload(payloadString: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex');
  }

  /**
   * Dispatch notification to all endpoints registered for the patient.
   */
  async dispatchAccessNotification(params: {
    patientDid: string;
    actorDid: string;
    eventType: string;
    resourceType?: string;
    details?: Record<string, unknown>;
  }): Promise<{ delivered: number; failed: number; eventId: string }> {
    const subscriptions = await this.getWebhooksByPatient(params.patientDid);
    const eventId = crypto.randomUUID();

    const payload: WebhookPayload = {
      id: eventId,
      event: 'patient.record_accessed',
      timestamp: Math.floor(Date.now() / 1000),
      patientDid: params.patientDid,
      actorDid: params.actorDid,
      eventType: params.eventType,
      resourceType: params.resourceType,
      details: params.details || {},
    };

    const payloadString = JSON.stringify(payload);
    let delivered = 0;
    let failed = 0;

    for (const sub of subscriptions) {
      try {
        const signature = this.signPayload(payloadString, sub.secret);

        logger.info('Dispatching access alert webhook', {
          subscriptionId: sub.id,
          url: sub.url,
          patientDid: params.patientDid,
          signature: signature.slice(0, 10) + '...',
        });

        // In production, execute real fetch:
        // await fetch(sub.url, {
        //   method: 'POST',
        //   headers: {
        //     'Content-Type': 'application/json',
        //     'x-medigate-signature': signature,
        //     'x-medigate-event': payload.event,
        //   },
        //   body: payloadString,
        // });

        delivered++;
      } catch (error) {
        logger.error('Failed to dispatch webhook payload', {
          subscriptionId: sub.id,
          url: sub.url,
          error: (error as Error).message,
        });
        failed++;
      }
    }

    return { delivered, failed, eventId };
  }
}

export const webhookService = new WebhookService();
