/**
 * MediGate Backend - Application Entry Point
 *
 * Express server with middleware, routes, and error handling.
 * This is the main entry point for the orchestrator service.
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import { stellarService } from './services/stellar.service';
import { logger } from './utils/logger';
import routes from './routes';

const app = express();

// ============================================
// Middleware Setup
// ============================================

// Security headers
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: config.server.isDev ? '*' : process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Stellar-Signature', 'X-Stellar-Public-Key'],
    credentials: true,
  })
);

// Request logging
app.use(morgan(config.server.isDev ? 'dev' : 'combined'));

// Body parsing
app.use(express.json({ limit: '10mb' })); // Increased limit for FHIR bundles
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use('/api/', apiRateLimiter);

// ============================================
// Routes
// ============================================

app.use(routes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested endpoint does not exist',
    },
    timestamp: Date.now(),
  });
});

// ============================================
// Error Handler (must be last)
// ============================================

app.use(errorHandler);

// ============================================
// Server Startup
// ============================================

async function start(): Promise<void> {
  try {
    // Initialize Stellar service
    await stellarService.initialize();

    // Start the server
    app.listen(config.server.port, () => {
      logger.info('MediGate backend server started', {
        port: config.server.port,
        environment: config.server.nodeEnv,
        stellarNetwork: config.stellar.network,
      });

      logger.info('Available endpoints:', {
        health: `http://localhost:${config.server.port}/health`,
        api: `http://localhost:${config.server.port}/api`,
      });
    });
  } catch (error) {
    logger.error('Failed to start server', {
      error: (error as Error).message,
    });
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  process.exit(0);
});

// Unhandled rejection handler
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise rejection', {
    reason: (reason as Error).message,
  });
});

// Uncaught exception handler
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

start();

export default app;
