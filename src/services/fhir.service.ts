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
}

export const fhirService = new FhirService();
