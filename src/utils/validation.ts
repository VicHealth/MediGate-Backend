/**
 * MediGate Backend - Validation Schemas
 *
 * Zod schemas for request validation.
 */

import { z } from 'zod';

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
  patientDid: z.string().min(1, 'Patient DID is required'),
  providerDid: z.string().min(1, 'Provider DID is required'),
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
  patientDid: z.string().min(1, 'Patient DID is required'),
});

// ============================================
// Break-Glass Schemas
// ============================================

export const breakGlassSchema = z.object({
  patientDid: z.string().min(1, 'Patient DID is required'),
  requesterDid: z.string().min(1, 'Requester DID is required'),
  hospitalDid: z.string().min(1, 'Hospital DID is required'),
  reason: z.string().min(10, 'Reason must be at least 10 characters').max(500),
});

export const approveBreakGlassSchema = z.object({
  requestId: z.string().min(1, 'Request ID is required'),
  guardianDid: z.string().min(1, 'Guardian DID is required'),
  approve: z.boolean(),
});

// ============================================
// FHIR Schemas
// ============================================

export const fhirResourceSchema = z.object({
  resourceType: z.string().min(1, 'Resource type is required'),
  id: z.string().min(1, 'Resource ID is required'),
});
