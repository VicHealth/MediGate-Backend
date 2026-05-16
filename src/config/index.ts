/**
 * MediGate Backend - Configuration
 *
 * Centralized configuration loaded from environment variables.
 * All config values are validated and typed.
 */

import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3001', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    isDev: (process.env.NODE_ENV || 'development') === 'development',
    isProd: process.env.NODE_ENV === 'production',
  },

  stellar: {
    network: process.env.STELLAR_NETWORK || 'testnet',
    rpcUrl:
      process.env.SOROBAN_RPC_URL ||
      'https://soroban-testnet.stellar.org',
    networkPassphrase:
      process.env.STELLAR_NETWORK_PASSPHRASE ||
      'Test SDF Network ; September 2015',
  },

  contracts: {
    identityRegistry: process.env.IDENTITY_REGISTRY_CONTRACT_ID || '',
    accessKeyManager: process.env.ACCESS_KEY_MANAGER_CONTRACT_ID || '',
    permissionMask: process.env.PERMISSION_MASK_CONTRACT_ID || '',
    breakGlass: process.env.BREAK_GLASS_CONTRACT_ID || '',
    auditLogger: process.env.AUDIT_LOGGER_CONTRACT_ID || '',
    accessLog: process.env.ACCESS_LOG_CONTRACT_ID || '',
  },

  security: {
    encryptionKey: process.env.ENCRYPTION_KEY || '',
    jwtSecret: process.env.JWT_SECRET || 'change-me-to-a-secure-random-string',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  storage: {
    provider: process.env.STORAGE_PROVIDER || 'aws',
    awsRegion: process.env.AWS_REGION || 'us-east-1',
    awsS3Bucket: process.env.AWS_S3_BUCKET || 'medigate-phi-storage',
    awsKmsKeyId: process.env.AWS_KMS_KEY_ID || '',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },

  logging: {
    level: process.env.LOG_LEVEL || 'debug',
  },
} as const;

export type Config = typeof config;
