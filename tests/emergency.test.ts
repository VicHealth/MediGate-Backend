/**
 * MediGate Backend - Emergency Break-Glass & Escalation Tests
 */

import { describe, it, expect } from 'vitest';
import { breakGlassService } from '../src/services/break-glass.service';

describe('Break-Glass Emergency Coordinator', () => {
  const VALID_NPI = '1234567893';
  const INVALID_NPI = '1234567890';

  describe('NPI Verification', () => {
    it('should validate 10-digit NPIs with correct CMS Luhn checksum', () => {
      expect(breakGlassService.validateNpi(VALID_NPI)).toBe(true);
      expect(breakGlassService.validateNpi(INVALID_NPI)).toBe(false);
      expect(breakGlassService.validateNpi('short')).toBe(false);
      expect(breakGlassService.validateNpi('1234567890123')).toBe(false);
    });

    it('should verify doctor credentials against medical registry', async () => {
      const res = await breakGlassService.verifyDoctorCredentials(VALID_NPI, 'MD-9911');
      expect(res.valid).toBe(true);
      expect(res.activeLicense).toBe(true);
      expect(res.specialty).toContain('Emergency');
    });

    it('should reject unverified or invalid doctor NPIs', async () => {
      await expect(
        breakGlassService.verifyDoctorCredentials(INVALID_NPI)
      ).rejects.toThrow('Invalid National Provider Identifier');
    });
  });

  describe('Emergency Break-Glass Flow', () => {
    it('should initiate standard emergency request with pending status', async () => {
      const req = await breakGlassService.initiateRequest({
        patientDid: 'did:stellar:PATIENT001',
        requesterDid: 'did:stellar:DOCTOR001',
        hospitalDid: 'did:stellar:HOSPITAL001',
        reason: 'Severe trauma in emergency room',
      });

      expect(req.id).toBeDefined();
      expect(req.status).toBe('pending');
      expect(req.isHighRisk).toBe(false);
      expect(req.guardianApprovals.length).toBe(0);
    });

    it('should approve standard request after sufficient guardian approvals', async () => {
      const req = await breakGlassService.initiateRequest({
        patientDid: 'did:stellar:PATIENT002',
        requesterDid: 'did:stellar:DOCTOR002',
        hospitalDid: 'did:stellar:HOSPITAL001',
        reason: 'Patient unconscious, need allergy history',
      });

      // First guardian
      const afterFirst = await breakGlassService.resolveRequest(req.id, 'did:stellar:GUARDIAN1', true);
      expect(afterFirst.status).toBe('pending');
      expect(afterFirst.guardianApprovals.length).toBe(1);

      // Second guardian
      const afterSecond = await breakGlassService.resolveRequest(req.id, 'did:stellar:GUARDIAN2', true);
      expect(afterSecond.status).toBe('approved');
      expect(afterSecond.resolvedAt).toBeDefined();
    });

    it('should deny request when guardian denies', async () => {
      const req = await breakGlassService.initiateRequest({
        patientDid: 'did:stellar:PATIENT003',
        requesterDid: 'did:stellar:DOCTOR003',
        hospitalDid: 'did:stellar:HOSPITAL001',
        reason: 'Patient unconscious',
      });

      const denied = await breakGlassService.resolveRequest(req.id, 'did:stellar:GUARDIAN1', false);
      expect(denied.status).toBe('denied');
    });
  });

  describe('High-Risk Escalation & Cryptographic Signing', () => {
    it('should escalate request, verify NPI, and generate Soroban transaction payload with cryptographic auth token', async () => {
      const req = await breakGlassService.initiateRequest({
        patientDid: 'did:stellar:PATIENT_PSYCH',
        requesterDid: 'did:stellar:DR_ATTENDING',
        hospitalDid: 'did:stellar:HOSPITAL_ER',
        reason: 'High-risk psychiatric intervention',
      });

      const escalated = await breakGlassService.escalateHighRiskRequest({
        requestId: req.id,
        requesterDid: 'did:stellar:DR_ATTENDING',
        npi: VALID_NPI,
        stateLicense: 'NY-44882',
        clinicalCosignerDid: 'did:stellar:CHIEF_OF_MEDICINE',
      });

      expect(escalated.request.isHighRisk).toBe(true);
      expect(escalated.request.npi).toBe(VALID_NPI);
      expect(escalated.request.clinicalCosigners).toContain('did:stellar:CHIEF_OF_MEDICINE');
      expect(escalated.authToken).toBeDefined();
      expect(escalated.authToken.length).toBe(64); // HMAC-SHA256 hex string
      expect(escalated.sorobanPayload).toBeDefined();
      expect(escalated.sorobanPayload.function).toBe('initiate_break_glass');
      expect((escalated.sorobanPayload.args as any).is_high_risk).toBe(true);
    });

    it('should require dual approval (guardians + clinical co-signer) for high-risk records', async () => {
      const req = await breakGlassService.initiateRequest({
        patientDid: 'did:stellar:PATIENT_HIGH_RISK',
        requesterDid: 'did:stellar:DR_ATTENDING',
        hospitalDid: 'did:stellar:HOSPITAL_ER',
        reason: 'Critical high-risk psychiatric emergency',
        isHighRisk: true,
      });

      // Guardian 1 approves
      await breakGlassService.resolveRequest(req.id, 'did:stellar:G1', true);
      // Guardian 2 approves
      const reqAfterGuardians = await breakGlassService.resolveRequest(req.id, 'did:stellar:G2', true);

      // Guardians approved (2/2), but still pending because it is high-risk and needs clinical co-signer
      expect(reqAfterGuardians.status).toBe('pending');

      // Clinical co-signature
      const approved = await breakGlassService.cosignHighRiskRequest(req.id, 'did:stellar:DR_CHIEF');
      expect(approved.status).toBe('approved');
      expect(approved.clinicalCosigners).toContain('did:stellar:DR_CHIEF');
    });
  });
});
