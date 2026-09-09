/**
 * MediGate Backend - FHIR Service
 *
 * Handles FHIR R4 data parsing, validation, and transformation.
 * Provides interoperability between different healthcare data formats.
 */

import { logger } from '../utils/logger';
import { ValidationError } from '../utils/errors';
import { FhirResource } from '../types';

/**
 * Supported FHIR resource types for MediGate.
 */
const SUPPORTED_RESOURCE_TYPES = [
  'Patient',
  'Observation',
  'MedicationRequest',
  'AllergyIntolerance',
  'Condition',
  'Immunization',
  'Procedure',
  'DiagnosticReport',
  'DocumentReference',
  'CarePlan',
] as const;

export class FhirService {
  /**
   * Validate a FHIR resource against basic structural requirements.
   */
  validateResource(resource: unknown): FhirResource {
    const fhirResource = resource as FhirResource;

    if (!fhirResource || typeof fhirResource !== 'object') {
      throw new ValidationError('Invalid FHIR resource: must be an object');
    }

    if (!fhirResource.resourceType) {
      throw new ValidationError(
        'Invalid FHIR resource: resourceType is required'
      );
    }

    if (!SUPPORTED_RESOURCE_TYPES.includes(fhirResource.resourceType as any)) {
      throw new ValidationError(
        `Unsupported FHIR resource type: ${fhirResource.resourceType}. ` +
          `Supported types: ${SUPPORTED_RESOURCE_TYPES.join(', ')}`
      );
    }

    if (!fhirResource.id) {
      throw new ValidationError('Invalid FHIR resource: id is required');
    }

    return fhirResource;
  }

  /**
   * Parse a raw FHIR bundle into individual resources.
   */
  parseBundle(bundle: unknown): FhirResource[] {
    const fhirBundle = bundle as any;

    if (!fhirBundle || fhirBundle.resourceType !== 'Bundle') {
      throw new ValidationError('Invalid FHIR Bundle: resourceType must be "Bundle"');
    }

    if (!Array.isArray(fhirBundle.entry)) {
      throw new ValidationError('Invalid FHIR Bundle: entry array is required');
    }

    const resources: FhirResource[] = [];

    for (const entry of fhirBundle.entry) {
      if (entry.resource) {
        try {
          const validated = this.validateResource(entry.resource);
          resources.push(validated);
        } catch (error) {
          logger.warn('Skipping invalid resource in bundle', {
            error: (error as Error).message,
          });
        }
      }
    }

    return resources;
  }

  /**
   * Extract patient summary data from FHIR resources.
   * This creates a simplified view for the provider dashboard.
   */
  extractPatientSummary(resources: FhirResource[]): Record<string, unknown> {
    const summary: Record<string, unknown> = {
      patient: null,
      allergies: [],
      medications: [],
      conditions: [],
      labResults: [],
      immunizations: [],
    };

    for (const resource of resources) {
      switch (resource.resourceType) {
        case 'Patient':
          summary.patient = resource;
          break;
        case 'AllergyIntolerance':
          (summary.allergies as any[]).push(resource);
          break;
        case 'MedicationRequest':
          (summary.medications as any[]).push(resource);
          break;
        case 'Condition':
          (summary.conditions as any[]).push(resource);
          break;
        case 'Observation':
          (summary.labResults as any[]).push(resource);
          break;
        case 'Immunization':
          (summary.immunizations as any[]).push(resource);
          break;
      }
    }

    return summary;
  }

  /**
   * Convert FHIR data to a format suitable for the provider clinical dashboard.
   */
  toClinicalDashboard(fhirData: FhirResource[]): Record<string, unknown> {
    const summary = this.extractPatientSummary(fhirData);

    return {
      patientName: this.getPatientName(summary.patient as any),
      allergies: (summary.allergies as any[]).map((a: any) => ({
        substance: a.code?.text || 'Unknown',
        severity: a.reaction?.[0]?.severity || 'unknown',
        recordedDate: a.recordedDate,
      })),
      medications: (summary.medications as any[]).map((m: any) => ({
        name: m.medicationCodeableConcept?.text || 'Unknown',
        status: m.status,
        authoredOn: m.authoredOn,
      })),
      conditions: (summary.conditions as any[]).map((c: any) => ({
        name: c.code?.text || 'Unknown',
        clinicalStatus: c.clinicalStatus?.coding?.[0]?.code || 'unknown',
        onsetDate: c.onsetDateTime,
      })),
      labResults: (summary.labResults as any[]).map((l: any) => ({
        test: l.code?.text || l.code?.coding?.[0]?.display || 'Unknown',
        value: l.valueQuantity
          ? `${l.valueQuantity.value} ${l.valueQuantity.unit}`
          : l.valueCodeableConcept?.text || 'N/A',
        date: l.effectiveDateTime,
      })),
      immunizations: (summary.immunizations as any[]).map((i: any) => ({
        vaccine: i.vaccineCode?.text || 'Unknown',
        date: i.occurrenceDateTime,
        status: i.status,
      })),
    };
  }

  /**
   * Extract patient name from FHIR Patient resource.
   */
  private getPatientName(patient: any): string {
    if (!patient?.name?.[0]) return 'Unknown Patient';

    const name = patient.name[0];
    const given = name.given?.join(' ') || '';
    const family = name.family || '';
    return `${given} ${family}`.trim() || 'Unknown Patient';
  }

  /**
   * Mask a human name for privacy protection (e.g., "John Doe" -> "J*** D***").
   */
  maskName(fullName: string): string {
    if (!fullName || fullName.trim() === '' || fullName === 'Unknown Patient') {
      return 'Anonymous Patient';
    }
    const parts = fullName.trim().split(/\s+/);
    return parts
      .map((p) => (p.length > 0 ? `${p[0]}${'*'.repeat(Math.min(3, Math.max(1, p.length - 1)))}` : ''))
      .join(' ');
  }

  /**
   * Transform raw hospital FHIR R4 Patient resource into MediGate de-identified MaskedPatientRecord.
   * Strips all direct PII (street address, phone, email, SSN) while retaining clinical fields.
   */
  transformPatientToMasked(
    patient: unknown,
    permittedCategories: any[] = []
  ): import('../types').MaskedPatientRecord {
    const validated = this.validateResource(patient) as import('../types').FhirPatient;
    if (validated.resourceType !== 'Patient') {
      throw new ValidationError('Expected resourceType to be Patient');
    }

    const rawName = this.getPatientName(validated);
    const maskedName = this.maskName(rawName);

    // Birth year only (HIPAA safe-harbor de-identification standard)
    let birthYear: number | null = null;
    if (validated.birthDate) {
      const yearMatch = validated.birthDate.match(/^(\d{4})/);
      if (yearMatch) {
        birthYear = parseInt(yearMatch[1], 10);
      }
    }

    // Pseudonymized patient hash derived from identifier or ID
    const primaryId =
      validated.identifier?.[0]?.value || validated.id || 'unknown';
    const patientHash = `did:medigate:pt-${primaryId.slice(-8)}`;

    return {
      id: validated.id,
      patientHash,
      maskedName,
      birthYear,
      gender: validated.gender || 'unknown',
      active: validated.active ?? true,
      permittedCategories,
      unmaskedAt: Math.floor(Date.now() / 1000),
    };
  }

  /**
   * Transform raw hospital FHIR R4 Observation resource into MediGate MaskedObservationRecord.
   * Pseudonymizes subject references and standardizes LOINC clinical coding.
   */
  transformObservationToMasked(
    observation: unknown
  ): import('../types').MaskedObservationRecord {
    const validated = this.validateResource(observation) as import('../types').FhirObservation;
    if (validated.resourceType !== 'Observation') {
      throw new ValidationError('Expected resourceType to be Observation');
    }

    const coding = validated.code?.coding?.[0];
    const loincCode = coding?.code || 'UNKNOWN';
    const observationType =
      coding?.display || validated.code?.text || 'Clinical Observation';

    let value: string | number = 'N/A';
    let unit = '';

    if (validated.valueQuantity) {
      value = validated.valueQuantity.value;
      unit = validated.valueQuantity.unit || '';
    } else if (validated.valueCodeableConcept) {
      value = validated.valueCodeableConcept.text || 'N/A';
    }

    // De-identify patient reference to subject hash
    const rawSubjectRef = validated.subject?.reference || '';
    const subjectId = rawSubjectRef.replace(/^Patient\//, '');
    const patientHash = `did:medigate:pt-${subjectId.slice(-8)}`;

    const interpretation =
      validated.interpretation?.[0]?.coding?.[0]?.display ||
      validated.interpretation?.[0]?.text;

    let referenceRange: string | undefined;
    if (validated.referenceRange?.[0]) {
      const ref = validated.referenceRange[0];
      if (ref.low && ref.high) {
        referenceRange = `${ref.low.value} - ${ref.high.value} ${ref.low.unit || ''}`.trim();
      } else if (ref.text) {
        referenceRange = ref.text;
      }
    }

    return {
      id: validated.id,
      patientHash,
      observationType,
      loincCode,
      value,
      unit,
      effectiveDate: validated.effectiveDateTime || new Date().toISOString(),
      status: validated.status || 'final',
      interpretation,
      referenceRange,
    };
  }

  /**
   * Bidirectional adapter: Reconstruct compliant FHIR R4 Patient resource from MediGate masked record.
   */
  transformToFhirPatient(
    masked: Partial<import('../types').MaskedPatientRecord>
  ): import('../types').FhirPatient {
    const id = masked.id || crypto.randomUUID();
    const nameParts = (masked.maskedName || 'Anonymous Patient').split(' ');
    const family = nameParts.pop() || 'Patient';
    const given = nameParts.length > 0 ? nameParts : ['Anonymous'];

    return {
      resourceType: 'Patient',
      id,
      identifier: [
        {
          system: 'https://medigate.health/pseudonym',
          value: masked.patientHash || `did:medigate:pt-${id.slice(-8)}`,
        },
      ],
      name: [
        {
          use: 'anonymous',
          family,
          given,
        },
      ],
      gender: masked.gender || 'unknown',
      birthDate: masked.birthYear ? `${masked.birthYear}-01-01` : undefined,
      active: masked.active ?? true,
    };
  }

  /**
   * Bidirectional adapter: Reconstruct compliant FHIR R4 Observation resource from MediGate masked record.
   */
  transformToFhirObservation(
    masked: Partial<import('../types').MaskedObservationRecord>
  ): import('../types').FhirObservation {
    const id = masked.id || crypto.randomUUID();
    const patientRef = masked.patientHash
      ? `Patient/${masked.patientHash.replace('did:medigate:pt-', '')}`
      : 'Patient/anonymous';

    const fhirObs: import('../types').FhirObservation = {
      resourceType: 'Observation',
      id,
      status: masked.status || 'final',
      code: {
        coding: [
          {
            system: 'http://loinc.org',
            code: masked.loincCode || 'unknown',
            display: masked.observationType || 'Clinical Observation',
          },
        ],
        text: masked.observationType,
      },
      subject: {
        reference: patientRef,
      },
      effectiveDateTime: masked.effectiveDate || new Date().toISOString(),
    };

    if (typeof masked.value === 'number') {
      fhirObs.valueQuantity = {
        value: masked.value,
        unit: masked.unit || '',
        system: 'http://unitsofmeasure.org',
      };
    } else if (masked.value && masked.value !== 'N/A') {
      fhirObs.valueCodeableConcept = {
        text: String(masked.value),
      };
    }

    if (masked.interpretation) {
      fhirObs.interpretation = [
        {
          text: masked.interpretation,
        },
      ];
    }

    if (masked.referenceRange) {
      fhirObs.referenceRange = [
        {
          text: masked.referenceRange,
        },
      ];
    }

    return fhirObs;
  }
}

export const fhirService = new FhirService();

