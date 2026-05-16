/**
 * MediGate Backend - Type Definitions
 *
 * Core types used across the backend service.
 */

// ============================================
// Identity Types
// ============================================

export type UserRole = 'patient' | 'provider' | 'emergency_responder';

export interface User {
  id: string;
  stellarPublicKey: string;
  did: string;
  role: UserRole;
  email: string;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProviderInfo {
  userId: string;
  npi: string; // National Provider Identifier
  specialty: string;
  hospitalAffiliation: string;
  licenseNumber: string;
}

// ============================================
// Access Key Types
// ============================================

export type DataCategory =
  | 'allergies'
  | 'medications'
  | 'lab_results'
  | 'radiology'
  | 'cardiology'
  | 'mental_health'
  | 'immunizations'
  | 'vitals'
  | 'procedures'
  | 'genetics';

export interface AccessKey {
  id: string;
  patientDid: string;
  providerDid: string;
  permissionMask: DataCategory[];
  ttl: number; // Time-to-live in seconds
  issuedAt: number; // Unix timestamp
  expiresAt: number; // Unix timestamp
  isRevoked: boolean;
  signature: string; // Stellar transaction signature
}

export interface GrantAccessRequest {
  patientDid: string;
  providerDid: string;
  permissionMask: DataCategory[];
  ttl: number;
}

export interface RevokeAccessRequest {
  keyId: string;
  patientDid: string;
}

// ============================================
// Permission Mask Types
// ============================================

export interface PermissionMask {
  patientDid: string;
  providerDid: string;
  categories: DataCategory[];
  grantedAt: number;
  expiresAt: number;
}

// ============================================
// Break-Glass Types
// ============================================

export type BreakGlassStatus = 'pending' | 'approved' | 'denied' | 'expired';

export interface BreakGlassRequest {
  id: string;
  patientDid: string;
  requesterDid: string;
  hospitalDid: string;
  reason: string;
  status: BreakGlassStatus;
  requestedAt: number;
  resolvedAt?: number;
  guardianApprovals: string[]; // Guardian DIDs who approved
  requiredApprovals: number;
}

// ============================================
// Audit Types
// ============================================

export type AuditEventType =
  | 'key_granted'
  | 'key_revoked'
  | 'access_granted'
  | 'access_denied'
  | 'break_glass_initiated'
  | 'break_glass_resolved'
  | 'data_viewed'
  | 'data_updated'
  | 'patient_registered'
  | 'provider_registered';

export interface AuditEvent {
  id: string;
  eventType: AuditEventType;
  actorDid: string;
  targetDid: string;
  timestamp: number;
  metadata: Record<string, unknown>;
  transactionHash: string;
}

// ============================================
// FHIR Types
// ============================================

export interface FhirResource {
  resourceType: string;
  id: string;
  meta?: {
    versionId?: string;
    lastUpdated?: string;
    source?: string;
    tag?: Array<{
      system: string;
      code: string;
    }>;
  };
  [key: string]: unknown;
}

export interface FhirPatient extends FhirResource {
  resourceType: 'Patient';
  identifier: Array<{
    system: string;
    value: string;
  }>;
  name: Array<{
    use?: string;
    family: string;
    given: string[];
  }>;
  gender?: string;
  birthDate?: string;
}

export interface FhirObservation extends FhirResource {
  resourceType: 'Observation';
  subject: { reference: string };
  code: {
    coding: Array<{
      system: string;
      code: string;
      display: string;
    }>;
  };
  valueQuantity?: {
    value: number;
    unit: string;
  };
  effectiveDateTime?: string;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
