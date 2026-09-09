/**
 * MediGate Backend - Audit Service
 *
 * Records and retrieves immutable audit events for all access-related operations.
 * Events are logged on-chain (metadata only) and cached off-chain for quick retrieval.
 */

import { logger } from '../utils/logger';
import { stellarService } from './stellar.service';
import { config } from '../config';
import { AuditEvent, AuditEventType } from '../types';

/**
 * In-memory store for development/testing.
 * In production, this would be a database.
 */
const auditStore: AuditEvent[] = [];

export class AuditService {
  /**
   * Record a new audit event.
   * Stores metadata off-chain and submits the event hash on-chain.
   */
  async recordEvent(params: {
    eventType: AuditEventType;
    actorDid: string;
    targetDid: string;
    metadata?: Record<string, unknown>;
  }): Promise<AuditEvent> {
    const event: AuditEvent = {
      id: crypto.randomUUID(),
      eventType: params.eventType,
      actorDid: params.actorDid,
      targetDid: params.targetDid,
      timestamp: Math.floor(Date.now() / 1000),
      metadata: params.metadata || {},
      transactionHash: '', // Would be populated by contract invocation
    };

    // TODO: Submit event hash to Audit Logger contract on-chain
    // const result = await stellarService.invokeContract(
    //   config.contracts.auditLogger,
    //   'log_event',
    //   [event.id, event.eventType, event.actorDid, event.targetDid, event.timestamp]
    // );
    // event.transactionHash = result.transactionHash;

    auditStore.push(event);
    logger.debug('Audit event recorded', {
      eventId: event.id,
      eventType: event.eventType,
    });

    return event;
  }

  /**
   * Get audit events for a specific DID (as actor or target).
   */
  async getEventsForDid(
    did: string,
    options?: {
      eventTypes?: AuditEventType[];
      limit?: number;
      offset?: number;
    }
  ): Promise<{ events: AuditEvent[]; total: number }> {
    let filtered = auditStore.filter(
      (e) => e.actorDid === did || e.targetDid === did
    );

    if (options?.eventTypes && options.eventTypes.length > 0) {
      filtered = filtered.filter((e) =>
        options.eventTypes!.includes(e.eventType)
      );
    }

    // Sort by timestamp descending (most recent first)
    filtered.sort((a, b) => b.timestamp - a.timestamp);

    const total = filtered.length;
    const limit = options?.limit || 50;
    const offset = options?.offset || 0;
    const events = filtered.slice(offset, offset + limit);

    return { events, total };
  }

  /**
   * Get all audit events with pagination.
   */
  async getAllEvents(options?: {
    limit?: number;
    offset?: number;
  }): Promise<{ events: AuditEvent[]; total: number }> {
    const limit = options?.limit || 50;
    const offset = options?.offset || 0;

    // Sort by timestamp descending
    const sorted = [...auditStore].sort((a, b) => b.timestamp - a.timestamp);

    return {
      events: sorted.slice(offset, offset + limit),
      total: sorted.length,
    };
  }

  /**
   * Query audit events with cursor pagination, date filtering, and actor/target search.
   */
  async queryEvents(params: {
    cursor?: string;
    limit?: number;
    startDate?: string;
    endDate?: string;
    actorDid?: string;
    targetDid?: string;
    did?: string;
    eventType?: string;
    search?: string;
  }): Promise<{
    events: AuditEvent[];
    total: number;
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    let filtered = [...auditStore];

    // Filter by actorDid
    if (params.actorDid) {
      filtered = filtered.filter((e) => e.actorDid === params.actorDid);
    }

    // Filter by targetDid
    if (params.targetDid) {
      filtered = filtered.filter((e) => e.targetDid === params.targetDid);
    }

    // Filter by DID (actor or target)
    if (params.did) {
      filtered = filtered.filter(
        (e) => e.actorDid === params.did || e.targetDid === params.did
      );
    }

    // Filter by eventType
    if (params.eventType) {
      filtered = filtered.filter((e) => e.eventType === params.eventType);
    }

    // Filter by date range
    if (params.startDate) {
      const startTime = Math.floor(new Date(params.startDate).getTime() / 1000);
      filtered = filtered.filter((e) => e.timestamp >= startTime);
    }
    if (params.endDate) {
      const endTime = Math.floor(new Date(params.endDate).getTime() / 1000);
      filtered = filtered.filter((e) => e.timestamp <= endTime);
    }

    // Search keyword across actor, target, eventType, metadata
    if (params.search && params.search.trim()) {
      const q = params.search.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.actorDid.toLowerCase().includes(q) ||
          e.targetDid.toLowerCase().includes(q) ||
          e.eventType.toLowerCase().includes(q) ||
          JSON.stringify(e.metadata).toLowerCase().includes(q)
      );
    }

    // Sort by timestamp descending, then id
    filtered.sort((a, b) => b.timestamp - a.timestamp || b.id.localeCompare(a.id));

    const total = filtered.length;

    // Apply cursor
    let startIndex = 0;
    if (params.cursor) {
      try {
        const decoded = Buffer.from(params.cursor, 'base64').toString('utf8');
        const [cursorTimestampStr, cursorId] = decoded.split(':');
        const cursorTimestamp = parseInt(cursorTimestampStr, 10);
        const index = filtered.findIndex(
          (e) =>
            e.timestamp < cursorTimestamp ||
            (e.timestamp === cursorTimestamp && e.id < cursorId)
        );
        if (index !== -1) {
          startIndex = index;
        }
      } catch (err) {
        logger.warn('Invalid cursor provided, falling back to beginning', {
          cursor: params.cursor,
        });
      }
    }

    const limit = Math.min(params.limit || 50, 100);
    const paginatedEvents = filtered.slice(startIndex, startIndex + limit);
    const hasMore = startIndex + limit < filtered.length;

    let nextCursor: string | null = null;
    if (hasMore && paginatedEvents.length > 0) {
      const lastEvent = paginatedEvents[paginatedEvents.length - 1];
      nextCursor = Buffer.from(`${lastEvent.timestamp}:${lastEvent.id}`).toString('base64');
    }

    return {
      events: paginatedEvents,
      total,
      nextCursor,
      hasMore,
    };
  }

  /**
   * Verify that an audit event exists on-chain by its transaction hash.
   */
  async verifyOnChain(eventId: string): Promise<boolean> {
    const event = auditStore.find((e) => e.id === eventId);
    if (!event || !event.transactionHash) {
      return false;
    }

    // TODO: Verify the transaction exists on Stellar
    // const tx = await stellarService.getTransaction(event.transactionHash);
    // return tx !== null;

    return true; // Placeholder
  }
}

export const auditService = new AuditService();
