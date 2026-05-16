/**
 * MediGate Backend - Access Key Service
 *
 * Manages time-bound access keys that patients grant to healthcare providers.
 * Keys have TTL (Time-to-Live) and granular permission masks.
 */

import { logger } from '../utils/logger';
import { stellarService } from './stellar.service';
import { config } from '../config';
import { NotFoundError, ValidationError } from '../utils/errors';
import { AccessKey, DataCategory, GrantAccessRequest } from '../types';

/**
 * In-memory store for development/testing.
 * In production, this would be a database.
 */
const accessKeyStore: Map<string, AccessKey> = new Map();

export class AccessKeyService {
  /**
   * Grant a new time-bound access key to a provider.
   */
  async grantAccess(params: GrantAccessRequest): Promise<AccessKey> {
    logger.info('Granting access key', {
      patient: params.patientDid,
      provider: params.providerDid,
      categories: params.permissionMask,
      ttl: params.ttl,
    });

    const now = Math.floor(Date.now() / 1000);
    const keyId = crypto.randomUUID();

    const accessKey: AccessKey = {
      id: keyId,
      patientDid: params.patientDid,
      providerDid: params.providerDid,
      permissionMask: params.permissionMask,
      ttl: params.ttl,
      issuedAt: now,
      expiresAt: now + params.ttl,
      isRevoked: false,
      signature: '', // Would be populated by contract invocation
    };

    // TODO: Invoke Access Key Manager contract to register the key on-chain
    // const result = await stellarService.invokeContract(
    //   config.contracts.accessKeyManager,
    //   'grant_access',
    //   [keyId, params.patientDid, params.providerDid, params.permissionMask, params.ttl]
    // );
    // accessKey.signature = result.signature;

    accessKeyStore.set(keyId, accessKey);
    logger.info('Access key granted', { keyId, expiresAt: accessKey.expiresAt });

    return accessKey;
  }

  /**
   * Revoke an active access key.
   */
  async revokeAccess(keyId: string, patientDid: string): Promise<AccessKey> {
    const key = accessKeyStore.get(keyId);
    if (!key) {
      throw new NotFoundError('AccessKey', keyId);
    }

    if (key.patientDid !== patientDid) {
      throw new ValidationError('Only the patient who issued the key can revoke it');
    }

    if (key.isRevoked) {
      throw new ValidationError('Access key has already been revoked');
    }

    // TODO: Invoke contract to revoke on-chain
    // await stellarService.invokeContract(
    //   config.contracts.accessKeyManager,
    //   'revoke_access',
    //   [keyId, patientDid]
    // );

    key.isRevoked = true;
    accessKeyStore.set(keyId, key);

    logger.info('Access key revoked', { keyId });
    return key;
  }

  /**
   * Get all active keys for a patient.
   */
  async getPatientActiveKeys(patientDid: string): Promise<AccessKey[]> {
    const now = Math.floor(Date.now() / 1000);

    return Array.from(accessKeyStore.values()).filter(
      (key) =>
        key.patientDid === patientDid &&
        !key.isRevoked &&
        key.expiresAt > now
    );
  }

  /**
   * Get all active keys for a provider.
   */
  async getProviderActiveKeys(providerDid: string): Promise<AccessKey[]> {
    const now = Math.floor(Date.now() / 1000);

    return Array.from(accessKeyStore.values()).filter(
      (key) =>
        key.providerDid === providerDid &&
        !key.isRevoked &&
        key.expiresAt > now
    );
  }

  /**
   * Validate an access key for a specific data category.
   * Returns true if the key is valid and has permission for the category.
   */
  async validateAccess(
    keyId: string,
    category: DataCategory
  ): Promise<boolean> {
    const key = accessKeyStore.get(keyId);
    if (!key) return false;

    const now = Math.floor(Date.now() / 1000);

    // Check if key is revoked or expired
    if (key.isRevoked || key.expiresAt <= now) {
      return false;
    }

    // Check if the category is in the permission mask
    return key.permissionMask.includes(category);
  }

  /**
   * Get a specific access key by ID.
   */
  async getById(keyId: string): Promise<AccessKey> {
    const key = accessKeyStore.get(keyId);
    if (!key) {
      throw new NotFoundError('AccessKey', keyId);
    }
    return key;
  }
}

export const accessKeyService = new AccessKeyService();
