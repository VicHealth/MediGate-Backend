/**
 * MediGate Backend - Hospital Webhook Dispatcher Tests
 */

import { describe, it, expect } from 'vitest';
import { webhookService } from '../src/services/webhook.service';

describe('Hospital Webhook Dispatcher (MG-B05)', () => {
  const PATIENT_DID = 'did:stellar:PATIENT_WH_01';
  const WEBHOOK_URL = 'https://hospital.org/api/webhooks/access-alert';
  const SECRET = 'test_webhook_secret_key_12345';

  it('should register a new webhook subscription for a patient', async () => {
    const sub = await webhookService.registerWebhook({
      patientDid: PATIENT_DID,
      url: WEBHOOK_URL,
      secret: SECRET,
    });

    expect(sub.id).toBeDefined();
    expect(sub.patientDid).toBe(PATIENT_DID);
    expect(sub.url).toBe(WEBHOOK_URL);
    expect(sub.active).toBe(true);
  });

  it('should retrieve registered webhooks for a patient', async () => {
    const list = await webhookService.getWebhooksByPatient(PATIENT_DID);
    expect(list.length).toBeGreaterThanOrEqual(1);
    expect(list[0].patientDid).toBe(PATIENT_DID);
  });

  it('should sign payload using HMAC-SHA256', () => {
    const payload = JSON.stringify({ message: 'health record accessed' });
    const sig1 = webhookService.signPayload(payload, SECRET);
    const sig2 = webhookService.signPayload(payload, SECRET);

    expect(sig1).toBeDefined();
    expect(sig1.length).toBe(64);
    expect(sig1).toBe(sig2);

    // Tampered payload has different signature
    const tamperedSig = webhookService.signPayload('tampered payload', SECRET);
    expect(tamperedSig).not.toBe(sig1);
  });

  it('should dispatch access notification payload to registered patient endpoints', async () => {
    const result = await webhookService.dispatchAccessNotification({
      patientDid: PATIENT_DID,
      actorDid: 'did:stellar:DR_ATTENDING',
      eventType: 'access_granted',
      resourceType: 'Patient',
      details: { category: 'vitals' },
    });

    expect(result.eventId).toBeDefined();
    expect(result.delivered).toBeGreaterThanOrEqual(1);
    expect(result.failed).toBe(0);
  });

  it('should remove a webhook subscription', async () => {
    const sub = await webhookService.registerWebhook({
      patientDid: 'did:stellar:TEMP_PATIENT',
      url: 'https://example.com/hook',
    });

    const deleted = await webhookService.removeWebhook(sub.id);
    expect(deleted).toBe(true);

    const remaining = await webhookService.getWebhooksByPatient('did:stellar:TEMP_PATIENT');
    expect(remaining.length).toBe(0);
  });
});
