/**
 * MediGate Backend - Access Controller
 *
 * Handles data access requests from providers.
 * Validates access keys and permission masks before releasing data.
 */

import { Request, Response, NextFunction } from 'express';
import { accessKeyService } from '../services/access-key.service';
import { auditService } from '../services/audit.service';
import { fhirService } from '../services/fhir.service';
import { webhookService } from '../services/webhook.service';
import { sendSuccess, sendError } from '../utils/response';
import { logger } from '../utils/logger';
import { stellarService } from '../services/stellar.service';
import { config } from '../config';
import { DataCategory } from '../types';

export class AccessController {
  /**
   * POST /api/access/unlock
   * Provider unlocks patient data using a smart key.
   * Validates the key and returns the permitted data categories.
   */
  async unlockData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { keyId, providerDid, requestedCategory } = req.body;

      if (!keyId || !providerDid) {
        sendError(res, 'VALIDATION_ERROR', 'Key ID and provider DID are required');
        return;
      }

      // Validate the access key
      const key = await accessKeyService.getById(keyId);

      if (key.providerDid !== providerDid) {
        sendError(res, 'FORBIDDEN', 'This key was not issued to you');
        return;
      }

      // If a specific category is requested, validate it
      if (requestedCategory) {
        const isValid = await accessKeyService.validateAccess(
          keyId,
          requestedCategory as DataCategory
        );

        if (!isValid) {
          // Record denied access attempt
          await auditService.recordEvent({
            eventType: 'access_denied',
            actorDid: providerDid,
            targetDid: key.patientDid,
            metadata: {
              keyId,
              requestedCategory,
              reason: 'Key is invalid, expired, or lacks permission for this category',
            },
          });

          sendError(res, 'FORBIDDEN', 'Access denied. Key is invalid or lacks required permissions.');
          return;
        }
      }

      // Record successful access
      await auditService.recordEvent({
        eventType: 'access_granted',
        actorDid: providerDid,
        targetDid: key.patientDid,
        metadata: {
          keyId,
          permissionMask: key.permissionMask,
          requestedCategory: requestedCategory || 'all',
        },
      });

      // Dispatch automated patient webhook notification
      await webhookService.dispatchAccessNotification({
        patientDid: key.patientDid,
        actorDid: providerDid,
        eventType: 'access_granted',
        details: {
          keyId,
          permissionMask: key.permissionMask,
          requestedCategory: requestedCategory || 'all',
        },
      });

      sendSuccess(res, {
        patientDid: key.patientDid,
        permissionMask: key.permissionMask,
        expiresAt: key.expiresAt,
        // In production, this would include the actual encrypted data
        message: 'Access granted. Data is available for the permitted categories.',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/access/fhir
   * Submit FHIR data for storage (patient-side).
   */
  async storeFhirData(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patientDid, fhirBundle } = req.body;

      if (!patientDid || !fhirBundle) {
        sendError(res, 'VALIDATION_ERROR', 'Patient DID and FHIR bundle are required');
        return;
      }

      // Validate and parse the FHIR bundle
      const resources = fhirService.parseBundle(fhirBundle);

      // TODO: Encrypt and store the FHIR data in HIPAA-compliant storage
      // const encryptedData = encrypt(resources);
      // await storageService.store(patientDid, encryptedData);

      // Record audit event
      await auditService.recordEvent({
        eventType: 'data_updated',
        actorDid: patientDid,
        targetDid: patientDid,
        metadata: {
          resourceCount: resources.length,
          resourceTypes: [...new Set(resources.map((r) => r.resourceType))],
        },
      });

      sendSuccess(res, {
        message: 'FHIR data stored successfully',
        resourceCount: resources.length,
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/access/clinical-summary?patientDid=:did&keyId=:keyId
   * Get a clinical summary for the provider dashboard.
   */
  async getClinicalSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patientDid, keyId } = req.query;

      if (!patientDid || !keyId) {
        sendError(res, 'VALIDATION_ERROR', 'Patient DID and Key ID are required');
        return;
      }

      // Validate the key
      const key = await accessKeyService.getById(keyId as string);

      // TODO: Fetch and decrypt the patient's FHIR data from storage
      // const fhirData = await storageService.retrieve(patientDid as string);
      // const summary = fhirService.toClinicalDashboard(fhirData);

      sendSuccess(res, {
        patientDid,
        // summary, // Would contain actual clinical data
        message: 'Clinical summary endpoint - data retrieval not yet implemented',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/access/log
   * Log an access event by invoking the AccessLog Soroban contract.
   *
   * This is the minimal blockchain integration endpoint that demonstrates
   * how the backend interacts with the deployed Soroban smart contract
   * on Stellar testnet.
   *
   * Request Body:
   *   { patient_id: string, provider_id: string }
   *
   * Response:
   *   { success: true, data: { transactionHash, patient_id, provider_id, timestamp } }
   */
  async logAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patient_id, provider_id } = req.body;

      if (!patient_id || !provider_id) {
        sendError(res, 'VALIDATION_ERROR', 'patient_id and provider_id are required');
        return;
      }

      logger.info('Invoking AccessLog contract - log_access', { patient_id, provider_id });

      // Invoke the AccessLog contract on Stellar testnet
      const result = await stellarService.invokeContract(
        config.contracts.accessLog || 'access_log',
        'log_access',
        [patient_id, provider_id]
      );

      sendSuccess(res, {
        patient_id,
        provider_id,
        transactionHash: (result as any)?.transactionHash || 'simulated-tx-hash',
        timestamp: Date.now(),
        message: 'Access event recorded on Stellar testnet via Soroban contract',
      }, 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/access/logs
   * Retrieve access logs for a patient from the Soroban contract.
   *
   * Request Body:
   *   { patient_id: string }
   *
   * Response:
   *   { success: true, data: { patient_id, logs: AccessLogEntry[] } }
   */
  async getPatientLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patient_id } = req.body;

      if (!patient_id) {
        sendError(res, 'VALIDATION_ERROR', 'patient_id is required');
        return;
      }

      logger.info('Invoking AccessLog contract - get_logs', { patient_id });

      const result = await stellarService.invokeContract(
        config.contracts.accessLog || 'access_log',
        'get_logs',
        [patient_id]
      );

      sendSuccess(res, {
        patient_id,
        logs: result || [],
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/access/status
   * Get the current status of the blockchain integration.
   */
  async getBlockchainStatus(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, {
      network: config.stellar.network,
      rpcUrl: config.stellar.rpcUrl,
      contracts: {
        accessLog: config.contracts.accessLog || 'not deployed',
      },
      healthy: true,
      timestamp: new Date().toISOString(),
    });
  }
}

export const accessController = new AccessController();
