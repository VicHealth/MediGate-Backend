/**
 * MediGate Backend - Route Definitions
 *
 * Centralized route registration for all API endpoints.
 */

import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { keysController } from '../controllers/keys.controller';
import { accessController } from '../controllers/access.controller';
import { emergencyController } from '../controllers/emergency.controller';
import { auditController } from '../controllers/audit.controller';
import { webhookController } from '../controllers/webhook.controller';
import { healthController } from '../controllers/health.controller';
import { authenticate, requireRole } from '../middleware/auth';
import { authRateLimiter, breakGlassRateLimiter } from '../middleware/rateLimiter';

const router = Router();

// ============================================
// Health Check Routes (no auth required)
// ============================================
router.get('/health', (req, res) => healthController.check(req, res));
router.get('/health/ready', (req, res) => healthController.readiness(req, res));

// ============================================
// Auth Routes (rate limited)
// ============================================
const authRouter = Router();
authRouter.use(authRateLimiter);

authRouter.post('/auth/register', (req, res, next) =>
  authController.register(req, res, next)
);
authRouter.post('/auth/login', (req, res, next) =>
  authController.login(req, res, next)
);
authRouter.post('/auth/recover', (req, res, next) =>
  authController.initiateRecovery(req, res, next)
);
authRouter.post('/auth/recover/complete', (req, res, next) =>
  authController.completeRecovery(req, res, next)
);

router.use('/api', authRouter);

// ============================================
// Key Management Routes (authenticated)
// ============================================
const keysRouter = Router();
keysRouter.use(authenticate);

keysRouter.post('/keys/grant', (req, res, next) =>
  keysController.grantAccess(req, res, next)
);
keysRouter.post('/keys/revoke', (req, res, next) =>
  keysController.revokeAccess(req, res, next)
);
keysRouter.get('/keys/active', (req, res, next) =>
  keysController.getActiveKeys(req, res, next)
);
keysRouter.get('/keys/:id', (req, res, next) =>
  keysController.getKeyById(req, res, next)
);

router.use('/api', keysRouter);

// ============================================
// Data Access Routes (authenticated)
// ============================================
const accessRouter = Router();
accessRouter.use(authenticate);

accessRouter.post('/access/unlock', (req, res, next) =>
  accessController.unlockData(req, res, next)
);
accessRouter.post('/access/fhir', (req, res, next) =>
  accessController.storeFhirData(req, res, next)
);
accessRouter.get('/access/clinical-summary', (req, res, next) =>
  accessController.getClinicalSummary(req, res, next)
);

// Blockchain Integration Routes (minimal - for Soroban contract interaction)
accessRouter.post('/access/log', (req, res, next) =>
  accessController.logAccess(req, res, next)
);
accessRouter.post('/access/logs', (req, res, next) =>
  accessController.getPatientLogs(req, res, next)
);
accessRouter.get('/access/blockchain-status', (req, res, next) =>
  accessController.getBlockchainStatus(req, res)
);

router.use('/api', accessRouter);

// ============================================
// Emergency Break-Glass Routes (rate limited)
// ============================================
const emergencyRouter = Router();
emergencyRouter.use(breakGlassRateLimiter);

emergencyRouter.post('/emergency/break-glass', (req, res, next) =>
  emergencyController.initiateBreakGlass(req, res, next)
);
emergencyRouter.post('/emergency/break-glass/escalate', (req, res, next) =>
  emergencyController.escalateBreakGlass(req, res, next)
);
emergencyRouter.post('/emergency/break-glass/resolve', (req, res, next) =>
  emergencyController.resolveBreakGlass(req, res, next)
);
emergencyRouter.get('/emergency/break-glass/pending', (req, res, next) =>
  emergencyController.getPendingRequests(req, res, next)
);
emergencyRouter.get('/emergency/break-glass/:id', (req, res, next) =>
  emergencyController.getBreakGlassRequest(req, res, next)
);

router.use('/api', emergencyRouter);

// ============================================
// Audit Routes (authenticated)
// ============================================
const auditRouter = Router();
auditRouter.use(authenticate);

auditRouter.get('/audit', (req, res, next) =>
  auditController.queryLogs(req, res, next)
);
auditRouter.get('/audit/logs', (req, res, next) =>
  auditController.queryLogs(req, res, next)
);
auditRouter.get('/audit/logs/all', (req, res, next) =>
  auditController.getAllLogs(req, res, next)
);
auditRouter.get('/audit/verify/:eventId', (req, res, next) =>
  auditController.verifyEvent(req, res, next)
);

router.use('/api', auditRouter);

// ============================================
// Webhook Routes (authenticated)
// ============================================
const webhooksRouter = Router();
webhooksRouter.use(authenticate);

webhooksRouter.post('/webhooks/register', (req, res, next) =>
  webhookController.register(req, res, next)
);
webhooksRouter.get('/webhooks', (req, res, next) =>
  webhookController.list(req, res, next)
);
webhooksRouter.delete('/webhooks/:id', (req, res, next) =>
  webhookController.delete(req, res, next)
);

router.use('/api', webhooksRouter);

export default router;

