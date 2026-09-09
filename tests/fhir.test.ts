/**
 * MediGate Backend - FHIR R4 Resource Transformation Tests
 */

import { describe, it, expect } from 'vitest';
import { fhirService } from '../src/services/fhir.service';
import { FhirPatient, FhirObservation } from '../src/types';

describe('FHIR Service & Transformation Adapter', () => {
  const samplePatient: FhirPatient = {
    resourceType: 'Patient',
    id: 'pat-998877',
    identifier: [
      { system: 'http://hl7.org/fhir/sid/us-ssn', value: '000-12-3456' },
      { system: 'https://hospital.org/mrn', value: 'MRN-445566' },
    ],
    name: [
      {
        use: 'official',
        family: 'Richardson',
        given: ['Eleanor', 'Marie'],
      },
    ],
    gender: 'female',
    birthDate: '1984-06-15',
    telecom: [
      { system: 'phone', value: '555-0199', use: 'home' },
      { system: 'email', value: 'eleanor.richardson@example.com' },
    ],
    address: [
      {
        line: ['123 Medical Way', 'Apt 4B'],
        city: 'Metropolis',
        state: 'NY',
        postalCode: '10001',
      },
    ],
    active: true,
  };

  const sampleObservation: FhirObservation = {
    resourceType: 'Observation',
    id: 'obs-332211',
    status: 'final',
    code: {
      coding: [
        {
          system: 'http://loinc.org',
          code: '8867-4',
          display: 'Heart rate',
        },
      ],
      text: 'Heart rate pulse',
    },
    subject: {
      reference: 'Patient/pat-998877',
    },
    effectiveDateTime: '2026-03-30T10:15:00Z',
    valueQuantity: {
      value: 72,
      unit: 'beats/minute',
      system: 'http://unitsofmeasure.org',
      code: '/min',
    },
    interpretation: [
      {
        text: 'Normal heart rate',
      },
    ],
    referenceRange: [
      {
        low: { value: 60, unit: '/min' },
        high: { value: 100, unit: '/min' },
      },
    ],
  };

  describe('De-identification / Masking (Hospital -> MediGate)', () => {
    it('should transform FHIR Patient into MaskedPatientRecord without exposing raw PII', () => {
      const masked = fhirService.transformPatientToMasked(samplePatient, ['vitals', 'lab_results']);

      expect(masked.id).toBe('pat-998877');
      expect(masked.patientHash).toContain('did:medigate:pt-');
      expect(masked.maskedName).toBe('E*** M*** R***');
      expect(masked.birthYear).toBe(1984);
      expect(masked.gender).toBe('female');
      expect(masked.active).toBe(true);
      expect(masked.permittedCategories).toContain('vitals');

      // Check that direct identifiers (SSN, phone, email, address) are NOT present on masked record
      expect((masked as any).telecom).toBeUndefined();
      expect((masked as any).address).toBeUndefined();
      expect((masked as any).identifier).toBeUndefined();
    });

    it('should transform FHIR Observation into MaskedObservationRecord', () => {
      const maskedObs = fhirService.transformObservationToMasked(sampleObservation);

      expect(maskedObs.id).toBe('obs-332211');
      expect(maskedObs.loincCode).toBe('8867-4');
      expect(maskedObs.observationType).toBe('Heart rate');
      expect(maskedObs.value).toBe(72);
      expect(maskedObs.unit).toBe('beats/minute');
      expect(maskedObs.patientHash).toContain('did:medigate:pt-');
      expect(maskedObs.referenceRange).toBe('60 - 100 /min');
      expect(maskedObs.interpretation).toBe('Normal heart rate');
    });
  });

  describe('Bidirectional Reconstruction (MediGate -> FHIR R4)', () => {
    it('should reconstruct a compliant FHIR R4 Patient from masked record', () => {
      const masked = fhirService.transformPatientToMasked(samplePatient);
      const reconstructed = fhirService.transformToFhirPatient(masked);

      expect(reconstructed.resourceType).toBe('Patient');
      expect(reconstructed.id).toBe(masked.id);
      expect(reconstructed.gender).toBe(masked.gender);
      expect(reconstructed.birthDate).toBe('1984-01-01');
      expect(reconstructed.identifier?.[0]?.value).toBe(masked.patientHash);
      expect(reconstructed.name?.[0]?.use).toBe('anonymous');
    });

    it('should reconstruct a compliant FHIR R4 Observation from masked record', () => {
      const maskedObs = fhirService.transformObservationToMasked(sampleObservation);
      const reconstructed = fhirService.transformToFhirObservation(maskedObs);

      expect(reconstructed.resourceType).toBe('Observation');
      expect(reconstructed.id).toBe(maskedObs.id);
      expect(reconstructed.status).toBe('final');
      expect(reconstructed.code.coding?.[0]?.code).toBe('8867-4');
      expect(reconstructed.valueQuantity?.value).toBe(72);
      expect(reconstructed.subject.reference).toContain('Patient/');
    });
  });

  describe('Name Masking Helper', () => {
    it('should mask names properly', () => {
      expect(fhirService.maskName('Alice Bob Smith')).toBe('A*** B** S***');
      expect(fhirService.maskName('Unknown Patient')).toBe('Anonymous Patient');
      expect(fhirService.maskName('')).toBe('Anonymous Patient');
    });
  });
});
