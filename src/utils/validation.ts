/**
 * MediGate Backend - Validation Schemas
 *
 * Zod schemas for request validation.
 */

import { z } from 'zod';

// ============================================
// Primitives & Core Healthcare Formats
// ============================================

/**
 * 10-digit National Provider Identifier (NPI) with CMS Luhn check.
 */
export const npiSchema = z
  .string()
  .regex(/^\d{10}$/, 'NPI must be an exact 10-digit numeric string')
  .refine((npi) => {
    const fullDigits = '80840' + npi;
    let sum = 0;
    let alternate = false;
    for (let i = fullDigits.length - 1; i >= 0; i--) {
      let n = parseInt(fullDigits.charAt(i), 10);
      if (alternate) {
        n *= 2;
        if (n > 9) n = (n % 10) + 1;
      }
      sum += n;
      alternate = !alternate;
    }
    return sum % 10 === 0;
  }, 'Invalid NPI checksum based on CMS Luhn algorithm');

/**
 * Decentralized Identifier (DID) format or Stellar account address.
 */
export const didSchema = z
  .string()
  .min(4, 'DID cannot be empty')
  .regex(
    /^(did:[a-zA-Z0-9]+:[a-zA-Z0-9._:-]+|G[A-Z0-9]{55})$/,
    'Must be a valid W3C DID (e.g. did:stellar:... or did:medigate:...) or Stellar public key'
  );

/**
 * ISO-8601 formatted timestamp string.
 */
export const iso8601TimestampSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/,
    'Must be a valid ISO-8601 formatted timestamp (e.g., 2026-03-30T12:00:00Z)'
  );

// ============================================
// Auth Schemas
// ============================================

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  role: z.enum(['patient', 'provider'], {
    errorMap: () => ({ message: 'Role must be either "patient" or "provider"' }),
  }),
  displayName: z.string().min(2, 'Display name must be at least 2 characters').max(100),
  ...(process.env.NODE_ENV === 'development'
    ? {}
    : { recoveryEmail: z.string().email('Invalid recovery email').optional() }),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  signature: z.string().min(1, 'Signature is required'),
});

// ============================================
// Access Key Schemas
// ============================================

export const grantAccessSchema = z.object({
  patientDid: didSchema,
  providerDid: didSchema,
  permissionMask: z
    .array(
      z.enum([
        'allergies',
        'medications',
        'lab_results',
        'radiology',
        'cardiology',
        'mental_health',
        'immunizations',
        'vitals',
        'procedures',
        'genetics',
      ])
    )
    .min(1, 'At least one permission category is required'),
  ttl: z
    .number()
    .int()
    .min(300, 'TTL must be at least 5 minutes (300 seconds)')
    .max(31536000, 'TTL cannot exceed 1 year (31536000 seconds)'),
});

export const revokeAccessSchema = z.object({
  keyId: z.string().min(1, 'Key ID is required'),
  patientDid: didSchema,
});

// ============================================
// Break-Glass Schemas
// ============================================

export const breakGlassSchema = z.object({
  patientDid: didSchema,
  requesterDid: didSchema,
  hospitalDid: didSchema,
  reason: z.string().min(10, 'Reason must be at least 10 characters').max(500),
  isHighRisk: z.boolean().optional(),
});

export const approveBreakGlassSchema = z.object({
  requestId: z.string().min(1, 'Request ID is required'),
  guardianDid: didSchema,
  approve: z.boolean(),
});

export const escalateBreakGlassSchema = z.object({
  requestId: z.string().min(1, 'Request ID is required'),
  requesterDid: didSchema,
  npi: npiSchema,
  stateLicense: z.string().min(2).optional(),
  clinicalCosignerDid: didSchema.optional(),
});

// ============================================
// Audit Schemas
// ============================================

export const auditQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  page: z.coerce.number().int().min(1).optional(),
  startDate: iso8601TimestampSchema.optional(),
  endDate: iso8601TimestampSchema.optional(),
  actorDid: z.string().optional(),
  targetDid: z.string().optional(),
  did: z.string().optional(),
  eventType: z.string().optional(),
  search: z.string().optional(),
});

// ============================================
// Webhook Schemas
// ============================================

export const registerWebhookSchema = z.object({
  patientDid: didSchema,
  url: z.string().url('Webhook URL must be a valid HTTP/HTTPS endpoint'),
  secret: z.string().min(8, 'Secret must be at least 8 characters').optional(),
  eventTypes: z.array(z.string()).default(['patient.record_accessed']),
});

// ============================================
// FHIR Schemas
// ============================================

export const fhirResourceSchema = z.object({
  resourceType: z.string().min(1, 'Resource type is required'),
  id: z.string().min(1, 'Resource ID is required'),
});
