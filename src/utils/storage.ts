import { FieldwiseState } from '../types/fieldwise';
import { createSampleDataState } from '../data/sampleData';

const STORAGE_KEY = 'fieldwise_app_state_v1';

export function loadAppState(): FieldwiseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createSampleDataState();
      saveAppState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as FieldwiseState;
    return {
      farms: Array.isArray(parsed.farms) ? parsed.farms : [],
      fields: Array.isArray(parsed.fields) ? parsed.fields : [],
      zones: Array.isArray(parsed.zones) ? parsed.zones : [],
      observations: Array.isArray(parsed.observations) ? parsed.observations : [],
      droneImages: Array.isArray(parsed.droneImages) ? parsed.droneImages : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    };
  } catch {
    return createSampleDataState();
  }
}

export function saveAppState(state: FieldwiseState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Browser storage limit reached. Try removing large drone images.',
    };
  }
}

export function removeSampleRecords(state: FieldwiseState): FieldwiseState {
  return {
    farms: state.farms.filter((item) => !item.isSample),
    fields: state.fields.filter((item) => !item.isSample),
    zones: state.zones.filter((item) => !item.isSample),
    observations: state.observations.filter((item) => !item.isSample),
    droneImages: state.droneImages.filter((item) => !item.isSample),
    recommendations: state.recommendations.filter((item) => !item.isSample),
  };
}

export function hasSampleRecords(state: FieldwiseState): boolean {
  return (
    state.farms.some((f) => f.isSample) ||
    state.fields.some((f) => f.isSample) ||
    state.zones.some((z) => z.isSample) ||
    state.observations.some((o) => o.isSample) ||
    state.droneImages.some((d) => d.isSample) ||
    state.recommendations.some((r) => r.isSample)
  );
}
