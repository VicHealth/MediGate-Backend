/**
 * MediGate Backend - Audit Trail & Query Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { auditService } from '../src/services/audit.service';

describe('Audit Trail Service', () => {
  beforeEach(async () => {
    // Populate sample audit records
    await auditService.recordEvent({
      eventType: 'access_granted',
      actorDid: 'did:stellar:DR_ALICE',
      targetDid: 'did:stellar:PATIENT_BOB',
      metadata: { department: 'Cardiology', action: 'ECG Review' },
    });

    await auditService.recordEvent({
      eventType: 'data_viewed',
      actorDid: 'did:stellar:DR_ALICE',
      targetDid: 'did:stellar:PATIENT_CHARLIE',
      metadata: { department: 'Cardiology', action: 'Lab Results' },
    });

    await auditService.recordEvent({
      eventType: 'access_denied',
      actorDid: 'did:stellar:DR_EVE',
      targetDid: 'did:stellar:PATIENT_BOB',
      metadata: { department: 'Oncology', reason: 'Expired Key' },
    });

    await auditService.recordEvent({
      eventType: 'break_glass_initiated',
      actorDid: 'did:stellar:DR_EMERGENCY',
      targetDid: 'did:stellar:PATIENT_DAVE',
      metadata: { hospital: 'General Hospital', traumaLevel: 1 },
    });
  });

  describe('Basic Audit Logging', () => {
    it('should record an event and assign an ID and timestamp', async () => {
      const event = await auditService.recordEvent({
        eventType: 'key_granted',
        actorDid: 'did:stellar:PATIENT_BOB',
        targetDid: 'did:stellar:DR_ALICE',
        metadata: { ttl: 3600 },
      });

      expect(event.id).toBeDefined();
      expect(event.eventType).toBe('key_granted');
      expect(event.timestamp).toBeGreaterThan(0);
    });

    it('should retrieve events for a specific DID', async () => {
      const { events, total } = await auditService.getEventsForDid('did:stellar:DR_ALICE');
      expect(total).toBeGreaterThanOrEqual(2);
      expect(events.every((e) => e.actorDid === 'did:stellar:DR_ALICE' || e.targetDid === 'did:stellar:DR_ALICE')).toBe(true);
    });
  });

  describe('Cursor Pagination, Filtering & Search (MG-B04)', () => {
    it('should paginate results using limit and return cursor for next page', async () => {
      const page1 = await auditService.queryEvents({ limit: 2 });
      expect(page1.events.length).toBe(2);
      expect(page1.hasMore).toBe(true);
      expect(page1.nextCursor).toBeDefined();

      // Query page 2 with nextCursor
      const page2 = await auditService.queryEvents({ cursor: page1.nextCursor!, limit: 2 });
      expect(page2.events.length).toBeGreaterThan(0);
      expect(page2.events[0].id).not.toBe(page1.events[0].id);
    });

    it('should filter events by actorDid', async () => {
      const result = await auditService.queryEvents({ actorDid: 'did:stellar:DR_EVE' });
      expect(result.events.length).toBeGreaterThanOrEqual(1);
      expect(result.events.every((e) => e.actorDid === 'did:stellar:DR_EVE')).toBe(true);
    });

    it('should filter events by eventType', async () => {
      const result = await auditService.queryEvents({ eventType: 'break_glass_initiated' });
      expect(result.events.length).toBeGreaterThanOrEqual(1);
      expect(result.events.every((e) => e.eventType === 'break_glass_initiated')).toBe(true);
    });

    it('should search keywords across metadata and identifiers', async () => {
      const result = await auditService.queryEvents({ search: 'Cardiology' });
      expect(result.events.length).toBeGreaterThanOrEqual(2);
      expect(
        result.events.every((e) => JSON.stringify(e.metadata).includes('Cardiology'))
      ).toBe(true);
    });
  });
});
