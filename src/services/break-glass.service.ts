/**
 * MediGate Backend - Break-Glass Service
 *
 * Emergency access protocol that allows authorized hospital wallets
 * to access critical patient data when the patient is incapacitated.
 * Requires guardian co-signing for approval.
 */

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
   * Initiate a Break-Glass emergency request.
   */
  async initiateRequest(params: {
    patientDid: string;
    requesterDid: string;
    hospitalDid: string;
    reason: string;
  }): Promise<BreakGlassRequest> {
    logger.info('Initiating Break-Glass request', {
      patient: params.patientDid,
      requester: params.requesterDid,
      hospital: params.hospitalDid,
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
    };

    // TODO: Invoke Break-Glass contract to register request on-chain
    // await stellarService.invokeContract(
    //   config.contracts.breakGlass,
    //   'initiate_break_glass',
    //   [request.id, params.patientDid, params.requesterDid, params.hospitalDid, params.reason]
    // );

    breakGlassStore.set(request.id, request);
    logger.info('Break-Glass request initiated', { requestId: request.id });

    return request;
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
        request.status = 'approved';
        request.resolvedAt = Math.floor(Date.now() / 1000);

        // TODO: Invoke contract to approve on-chain
        // await stellarService.invokeContract(
        //   config.contracts.breakGlass,
        //   'approve_break_glass',
        //   [requestId]
        // );
      }
    } else {
      request.status = 'denied';
      request.resolvedAt = Math.floor(Date.now() / 1000);

      // TODO: Invoke contract to deny on-chain
      // await stellarService.invokeContract(
      //   config.contracts.breakGlass,
      //   'deny_break_glass',
      //   [requestId]
      // );
    }

    breakGlassStore.set(requestId, request);
    logger.info('Break-Glass request resolved', {
      requestId,
      status: request.status,
    });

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
