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
  isHighRisk?: boolean;
  clinicalCosigners?: string[];
  npi?: string;
  sorobanPayload?: Record<string, unknown>;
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
  | 'break_glass_escalated'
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
  identifier?: Array<{
    system?: string;
    value: string;
  }>;
  name?: Array<{
    use?: string;
    family?: string;
    given?: string[];
  }>;
  gender?: string;
  birthDate?: string;
  telecom?: Array<{
    system: string;
    value: string;
    use?: string;
  }>;
  address?: Array<{
    line?: string[];
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  }>;
  active?: boolean;
}

export interface FhirObservation extends FhirResource {
  resourceType: 'Observation';
  status?: string;
  category?: Array<{
    coding: Array<{
      system: string;
      code: string;
      display?: string;
    }>;
  }>;
  code: {
    coding?: Array<{
      system?: string;
      code: string;
      display?: string;
    }>;
    text?: string;
  };
  subject: { reference: string };
  effectiveDateTime?: string;
  valueQuantity?: {
    value: number;
    unit: string;
    system?: string;
    code?: string;
  };
  valueCodeableConcept?: {
    text?: string;
    coding?: Array<{
      system: string;
      code: string;
      display?: string;
    }>;
  };
  interpretation?: Array<{
    coding?: Array<{
      system?: string;
      code?: string;
      display?: string;
    }>;
    text?: string;
  }>;
  referenceRange?: Array<{
    low?: { value: number; unit?: string };
    high?: { value: number; unit?: string };
    text?: string;
  }>;
}

/**
 * Masked Patient record with de-identified/pseudonymized fields for safe sharing.
 */
export interface MaskedPatientRecord {
  id: string;
  patientHash: string;
  maskedName: string; // e.g., "J*** D***" or "J. Doe"
  birthYear: number | null;
  gender: string;
  active: boolean;
  permittedCategories: DataCategory[];
  unmaskedAt: number;
}

/**
 * Masked Observation record with stripped patient identifiers and standard clinical values.
 */
export interface MaskedObservationRecord {
  id: string;
  patientHash: string;
  observationType: string;
  loincCode: string;
  value: string | number;
  unit: string;
  effectiveDate: string;
  status: string;
  interpretation?: string;
  referenceRange?: string;
}

// ============================================
// Webhook Types
// ============================================

export interface WebhookSubscription {
  id: string;
  patientDid: string;
  url: string;
  secret: string;
  eventTypes: string[];
  active: boolean;
  createdAt: number;
}

export interface WebhookPayload {
  id: string;
  event: string;
  timestamp: number;
  patientDid: string;
  actorDid: string;
  eventType: string;
  resourceType?: string;
  details: Record<string, unknown>;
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

export interface CursorPaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    limit: number;
    total: number;
    nextCursor: string | null;
    hasMore: boolean;
  };
}
