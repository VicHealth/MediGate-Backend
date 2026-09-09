/**
 * MediGate Backend - Break-Glass Service
 *
 * Emergency access protocol that allows authorized hospital wallets
 * to access critical patient data when the patient is incapacitated.
 * Requires guardian co-signing for approval.
 */

import crypto from 'crypto';
import { logger } from '../utils/logger';
import { stellarService } from './stellar.service';
import { config } from '../config';
import { NotFoundError, ValidationError } from '../utils/errors';
import { BreakGlassRequest, BreakGlassStatus } from '../types';

/**
 * In-memory store for development/testing.
 * In production, this would be a database.
 */
const breakGlassStore: Map<string, BreakGlassRequest> = new Map();

export class BreakGlassService {
  /**
   * Validate US National Provider Identifier (10 digits).
   */
  validateNpi(npi: string): boolean {
    if (!/^\d{10}$/.test(npi)) return false;
    // CMS prefix standard for Luhn formula check: 80840 + 10-digit NPI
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
  }

  /**
   * Verify doctor medical license and National Provider Identifier (NPI) credentials.
   */
  async verifyDoctorCredentials(
    npi: string,
    stateLicense?: string
  ): Promise<{ valid: boolean; physicianName: string; activeLicense: boolean; specialty: string }> {
    if (!this.validateNpi(npi)) {
      throw new ValidationError(`Invalid National Provider Identifier (NPI): ${npi}`);
    }

    // Mock registry lookup verification
    logger.info('Verifying physician credentials against registry', { npi, stateLicense });
    return {
      valid: true,
      physicianName: `Dr. Verified Physician (NPI ${npi})`,
      activeLicense: true,
      specialty: 'Emergency Medicine / Critical Care',
    };
  }

  /**
   * Initiate a Break-Glass emergency request.
   */
  async initiateRequest(params: {
    patientDid: string;
    requesterDid: string;
    hospitalDid: string;
    reason: string;
    isHighRisk?: boolean;
  }): Promise<BreakGlassRequest> {
    logger.info('Initiating Break-Glass request', {
      patient: params.patientDid,
      requester: params.requesterDid,
      hospital: params.hospitalDid,
      isHighRisk: params.isHighRisk ?? false,
    });

    const request: BreakGlassRequest = {
      id: crypto.randomUUID(),
      patientDid: params.patientDid,
      requesterDid: params.requesterDid,
      hospitalDid: params.hospitalDid,
      reason: params.reason,
      status: 'pending',
      requestedAt: Math.floor(Date.now() / 1000),
      guardianApprovals: [],
      requiredApprovals: 2, // Default: require 2 guardian approvals
      isHighRisk: params.isHighRisk || false,
      clinicalCosigners: [],
    };

    breakGlassStore.set(request.id, request);
    logger.info('Break-Glass request initiated', { requestId: request.id });

    return request;
  }

  /**
   * Escalate an emergency break-glass request for high-risk sensitive records.
   * Verifies physician NPI registry credentials and generates cryptographic authorization token for Soroban invocation.
   */
  async escalateHighRiskRequest(params: {
    requestId: string;
    requesterDid: string;
    npi: string;
    stateLicense?: string;
    clinicalCosignerDid?: string;
  }): Promise<{
    request: BreakGlassRequest;
    authToken: string;
    sorobanPayload: Record<string, unknown>;
  }> {
    const request = await this.getById(params.requestId);

    if (request.status !== 'pending') {
      throw new ValidationError(`Cannot escalate request with status '${request.status}'`);
    }

    // Verify physician medical credentials
    const credentials = await this.verifyDoctorCredentials(params.npi, params.stateLicense);
    if (!credentials.valid || !credentials.activeLicense) {
      throw new ValidationError('Physician credentials could not be verified by medical board registry');
    }

    request.isHighRisk = true;
    request.npi = params.npi;

    if (params.clinicalCosignerDid) {
      if (!request.clinicalCosigners) {
        request.clinicalCosigners = [];
      }
      if (!request.clinicalCosigners.includes(params.clinicalCosignerDid)) {
        request.clinicalCosigners.push(params.clinicalCosignerDid);
      }
    }

    // Cryptographic Token Signing using HMAC-SHA256
    const payloadToSign = `${request.id}:${request.patientDid}:${params.requesterDid}:${params.npi}:${request.requestedAt}`;
    const signingKey = process.env.ESCORT_SIGNING_KEY || 'medigate_break_glass_secret_signing_key_2026';
    const authToken = crypto
      .createHmac('sha256', signingKey)
      .update(payloadToSign)
      .digest('hex');

    // Prepare Soroban Transaction Invocation Payload
    const expiresAt = Math.floor(Date.now() / 1000) + 14400; // 4 hour timelock
    const sorobanPayload = {
      contractId: config.contracts.breakGlass || 'CBREAKGLASS0000000000000000000000000000000000000000000000000',
      function: 'initiate_break_glass',
      args: {
        request_id: request.id,
        patient: request.patientDid,
        requester: params.requesterDid,
        hospital: request.hospitalDid,
        reason: request.reason,
        required_approvals: request.requiredApprovals,
        is_high_risk: true,
      },
      authHeader: {
        token: authToken,
        npi: params.npi,
        expiresAt,
      },
    };

    request.sorobanPayload = sorobanPayload;
    breakGlassStore.set(request.id, request);

    logger.info('Break-glass request escalated with cryptographic authorization', {
      requestId: request.id,
      npi: params.npi,
    });

    return { request, authToken, sorobanPayload };
  }

  /**
   * Approve or deny a Break-Glass request by a guardian.
   */
  async resolveRequest(
    requestId: string,
    guardianDid: string,
    approve: boolean
  ): Promise<BreakGlassRequest> {
    const request = breakGlassStore.get(requestId);
    if (!request) {
      throw new NotFoundError('BreakGlassRequest', requestId);
    }

    if (request.status !== 'pending') {
      throw new ValidationError(
        `Break-Glass request is already ${request.status}`
      );
    }

    if (request.guardianApprovals.includes(guardianDid)) {
      throw new ValidationError('Guardian has already responded to this request');
    }

    if (approve) {
      request.guardianApprovals.push(guardianDid);

      // Check if we have enough approvals
      if (request.guardianApprovals.length >= request.requiredApprovals) {
        if (!request.isHighRisk || (request.clinicalCosigners && request.clinicalCosigners.length > 0)) {
          request.status = 'approved';
          request.resolvedAt = Math.floor(Date.now() / 1000);
        }
      }
    } else {
      request.status = 'denied';
      request.resolvedAt = Math.floor(Date.now() / 1000);
    }

    breakGlassStore.set(requestId, request);
    logger.info('Break-Glass request resolved', {
      requestId,
      status: request.status,
    });

    return request;
  }

  /**
   * Co-sign high-risk break-glass request by clinical authority.
   */
  async cosignHighRiskRequest(requestId: string, cosignerDid: string): Promise<BreakGlassRequest> {
    const request = await this.getById(requestId);
    if (request.status !== 'pending') {
      throw new ValidationError(`Break-Glass request is already ${request.status}`);
    }
    if (!request.isHighRisk) {
      throw new ValidationError('Request is not flagged as high-risk');
    }
    if (!request.clinicalCosigners) {
      request.clinicalCosigners = [];
    }
    if (request.clinicalCosigners.includes(cosignerDid)) {
      throw new ValidationError('Clinical authority has already co-signed this request');
    }
    request.clinicalCosigners.push(cosignerDid);

    if (
      request.guardianApprovals.length >= request.requiredApprovals &&
      request.clinicalCosigners.length > 0
    ) {
      request.status = 'approved';
      request.resolvedAt = Math.floor(Date.now() / 1000);
    }
    breakGlassStore.set(requestId, request);
    return request;
  }

  /**
   * Get a Break-Glass request by ID.
   */
  async getById(requestId: string): Promise<BreakGlassRequest> {
    const request = breakGlassStore.get(requestId);
    if (!request) {
      throw new NotFoundError('BreakGlassRequest', requestId);
    }
    return request;
  }

  /**
   * Get all Break-Glass requests for a patient.
   */
  async getPatientRequests(patientDid: string): Promise<BreakGlassRequest[]> {
    return Array.from(breakGlassStore.values()).filter(
      (req) => req.patientDid === patientDid
    );
  }

  /**
   * Get pending Break-Glass requests that need guardian approval.
   */
  async getPendingRequests(): Promise<BreakGlassRequest[]> {
    return Array.from(breakGlassStore.values()).filter(
      (req) => req.status === 'pending'
    );
  }
}

export const breakGlassService = new BreakGlassService();
