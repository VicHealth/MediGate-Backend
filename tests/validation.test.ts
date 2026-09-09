/**
 * MediGate Backend - Zod Input Validation Tests (MG-B07)
 */

import { describe, it, expect } from 'vitest';
import {
  npiSchema,
  didSchema,
  iso8601TimestampSchema,
  grantAccessSchema,
  breakGlassSchema,
  escalateBreakGlassSchema,
  auditQuerySchema,
  registerWebhookSchema,
} from '../src/utils/validation';

describe('Zod Validation Schemas (MG-B07)', () => {
  describe('NPI Validation', () => {
    it('should accept valid 10-digit NPI with Luhn checksum', () => {
      const valid = npiSchema.safeParse('1234567893');
      expect(valid.success).toBe(true);
    });

    it('should reject invalid NPIs (wrong length or checksum)', () => {
      expect(npiSchema.safeParse('1234567890').success).toBe(false);
      expect(npiSchema.safeParse('123').success).toBe(false);
      expect(npiSchema.safeParse('abcdefghij').success).toBe(false);
    });
  });

  describe('DID Validation', () => {
    it('should accept valid W3C DIDs and Stellar addresses', () => {
      expect(didSchema.safeParse('did:stellar:GB1234ABCD').success).toBe(true);
      expect(didSchema.safeParse('did:medigate:pt-12345678').success).toBe(true);
      expect(
        didSchema.safeParse('GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H').success
      ).toBe(true);
    });

    it('should reject malformed DIDs', () => {
      expect(didSchema.safeParse('invalid_did').success).toBe(false);
      expect(didSchema.safeParse('').success).toBe(false);
    });
  });

  describe('ISO-8601 Timestamp Validation', () => {
    it('should accept valid ISO-8601 strings', () => {
      expect(iso8601TimestampSchema.safeParse('2026-03-30T12:00:00Z').success).toBe(true);
      expect(iso8601TimestampSchema.safeParse('2026-03-30').success).toBe(true);
    });

    it('should reject non-ISO date formats', () => {
      expect(iso8601TimestampSchema.safeParse('30-03-2026').success).toBe(false);
      expect(iso8601TimestampSchema.safeParse('invalid date').success).toBe(false);
    });
  });

  describe('Route Schemas', () => {
    it('should validate grantAccessSchema', () => {
      const valid = grantAccessSchema.safeParse({
        patientDid: 'did:stellar:PATIENT',
        providerDid: 'did:stellar:PROVIDER',
        permissionMask: ['allergies', 'vitals'],
        ttl: 3600,
      });
      expect(valid.success).toBe(true);
    });

    it('should reject grantAccessSchema with empty permissions or low TTL', () => {
      const invalid = grantAccessSchema.safeParse({
        patientDid: 'did:stellar:PATIENT',
        providerDid: 'did:stellar:PROVIDER',
        permissionMask: [],
        ttl: 60, // less than 300
      });
      expect(invalid.success).toBe(false);
    });

    it('should validate escalateBreakGlassSchema', () => {
      const valid = escalateBreakGlassSchema.safeParse({
        requestId: 'req-001',
        requesterDid: 'did:stellar:DOCTOR',
        npi: '1234567893',
        stateLicense: 'NY-4488',
      });
      expect(valid.success).toBe(true);
    });

    it('should validate registerWebhookSchema', () => {
      const valid = registerWebhookSchema.safeParse({
        patientDid: 'did:stellar:PATIENT',
        url: 'https://hospital.org/callback',
      });
      expect(valid.success).toBe(true);
    });
  });
});
