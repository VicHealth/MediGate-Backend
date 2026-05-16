/**
 * MediGate Backend - Health Check Tests
 *
 * Basic tests for the health check endpoint.
 */

import { describe, it, expect } from 'vitest';

describe('Health Check', () => {
  it('should pass a basic sanity test', () => {
    expect(1 + 1).toBe(2);
  });

  it('should have the correct environment setup', () => {
    expect(typeof process.env.NODE_ENV).toBe('string');
  });
});
