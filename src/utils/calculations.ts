import { LatLngTuple, ManagementZone, ZoneName } from '../types/fieldwise';

export const ZONE_NAMES: ZoneName[] = ['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E'];

export const ZONE_COLORS: Record<ZoneName, string> = {
  'Zone A': '#15803d', // Deep green (Healthy)
  'Zone B': '#d97706', // Amber (Attention)
  'Zone C': '#0284c7', // Sky blue (Moisture)
  'Zone D': '#7c3aed', // Violet (Population variation)
  'Zone E': '#dc2626', // Crimson (Underutilised / Critical)
};

/**
 * Calculates geodesic polygon area in hectares from [lat, lng] coordinates
 * using the spherical excess formula on WGS84 Earth radius (6,378,137 m).
 */
export function calculatePolygonAreaHectares(coords: LatLngTuple[]): number {
  if (!coords || coords.length < 3) return 0;

  const R = 6378137; // Earth's equatorial radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  let area = 0;
  const len = coords.length;

  for (let i = 0; i < len; i++) {
    const [lat1, lon1] = coords[i];
    const [lat2, lon2] = coords[(i + 1) % len];
    area += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }

  area = Math.abs((area * R * R) / 2.0);
  const hectares = area / 10000;
  return Number(hectares.toFixed(2));
}

/**
 * Computes the centroid of a polygon.
 */
export function getPolygonCenter(coords: LatLngTuple[]): LatLngTuple {
  if (!coords || coords.length === 0) return [-14.986, 28.248];
  let latSum = 0;
  let lngSum = 0;
  for (const [lat, lng] of coords) {
    latSum += lat;
    lngSum += lng;
  }
  return [
    Number((latSum / coords.length).toFixed(6)),
    Number((lngSum / coords.length).toFixed(6)),
  ];
}

/**
 * Subdivides a field boundary's bounding box (or rectangle) into vertical strips
 * proportional to each zone's area so zones always render cleanly on the map
 * even when created via simplified manual entry.
 */
export function generateZoneStripPolygons(
  fieldBoundary: LatLngTuple[],
  zones: Array<{ name: ZoneName; areaHectares: number }>
): Record<ZoneName, LatLngTuple[]> {
  const result = {} as Record<ZoneName, LatLngTuple[]>;
  if (!fieldBoundary || fieldBoundary.length < 3 || zones.length === 0) {
    return result;
  }

  const lats = fieldBoundary.map((p) => p[0]);
  const lngs = fieldBoundary.map((p) => p[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const totalWeight = zones.reduce((acc, z) => acc + Math.max(z.areaHectares, 0.1), 0);
  let cursorLng = minLng;
  const lngSpan = maxLng - minLng;

  zones.forEach((zone, index) => {
    const weight = Math.max(zone.areaHectares, 0.1) / totalWeight;
    const nextLng = index === zones.length - 1 ? maxLng : cursorLng + lngSpan * weight;

    result[zone.name] = [
      [maxLat, Number(cursorLng.toFixed(6))],
      [maxLat, Number(nextLng.toFixed(6))],
      [minLat, Number(nextLng.toFixed(6))],
      [minLat, Number(cursorLng.toFixed(6))],
    ];
    cursorLng = nextLng;
  });

  return result;
}

export interface CalculationOutput {
  valid: boolean;
  formula: string;
  valuesUsed: string;
  resultText: string;
  numericResult: number | null;
  explanation: string;
  error?: string;
}

/**
 * A. Percentage of field occupied by a zone:
 * (Zone Area / Total Field Area) × 100
 */
export function calculateZonePercentage(
  zoneName: string,
  zoneAreaHa: number,
  totalFieldAreaHa: number
): CalculationOutput {
  const formula = '(Zone Area / Total Field Area) × 100';

  if (!Number.isFinite(zoneAreaHa) || !Number.isFinite(totalFieldAreaHa)) {
    return {
      valid: false,
      formula,
      valuesUsed: 'Invalid numerical input',
      resultText: 'Error',
      numericResult: null,
      explanation: 'Please enter valid numbers for both zone area and total field area.',
      error: 'Numerical inputs must be valid numbers.',
    };
  }

  if (totalFieldAreaHa <= 0) {
    return {
      valid: false,
      formula,
      valuesUsed: `Zone Area = ${zoneAreaHa} ha, Total Field Area = ${totalFieldAreaHa} ha`,
      resultText: 'Undefined (Division by zero)',
      numericResult: null,
      explanation: 'Total field area must be greater than 0 hectares to prevent division by zero.',
      error: 'Total field area must be greater than zero.',
    };
  }

  if (zoneAreaHa < 0) {
    return {
      valid: false,
      formula,
      valuesUsed: `Zone Area = ${zoneAreaHa} ha, Total Field Area = ${totalFieldAreaHa} ha`,
      resultText: 'Invalid',
      numericResult: null,
      explanation: 'Zone area cannot be negative.',
      error: 'Zone area must be zero or positive.',
    };
  }

  const pct = (zoneAreaHa / totalFieldAreaHa) * 100;
  const rounded = Number(pct.toFixed(2));

  return {
    valid: true,
    formula,
    valuesUsed: `(${zoneAreaHa} ha / ${totalFieldAreaHa} ha) × 100`,
    resultText: `${rounded}%`,
    numericResult: rounded,
    explanation: `${zoneName} occupies ${rounded}% of the total ${totalFieldAreaHa} hectare field (${zoneAreaHa} ha).`,
  };
}

/**
 * B. Average observation:
 * Sum of observations / Number of observations
 */
export function calculateAverageObservation(
  values: number[],
  metricName: string,
  unit: string
): CalculationOutput {
  const formula = 'Sum of observations / Number of observations';

  const cleanValues = values.filter((v) => Number.isFinite(v));
  if (cleanValues.length === 0) {
    return {
      valid: false,
      formula,
      valuesUsed: 'No recorded observations',
      resultText: 'N/A',
      numericResult: null,
      explanation: `No ${metricName.toLowerCase()} observations are available yet. Record at least one observation to avoid division by zero.`,
      error: 'Cannot divide by zero observations.',
    };
  }

  const sum = cleanValues.reduce((acc, val) => acc + val, 0);
  const avg = sum / cleanValues.length;
  const roundedAvg = unit === '%' ? Number(avg.toFixed(1)) : Math.round(avg);
  const roundedSum = unit === '%' ? Number(sum.toFixed(1)) : Math.round(sum);

  return {
    valid: true,
    formula,
    valuesUsed: `(${cleanValues.map((v) => v.toLocaleString()).join(' + ')}) / ${cleanValues.length} = ${roundedSum.toLocaleString()} / ${cleanValues.length}`,
    resultText: `${roundedAvg.toLocaleString()} ${unit}`,
    numericResult: roundedAvg,
    explanation: `Across ${cleanValues.length} recorded observation${cleanValues.length === 1 ? '' : 's'}, the average ${metricName.toLowerCase()} is ${roundedAvg.toLocaleString()} ${unit}.`,
  };
}

/**
 * C. Percentage difference:
 * ((Observed Value - Baseline Value) / Baseline Value) × 100
 */
export function calculatePercentageDifference(
  observedValue: number,
  baselineValue: number,
  metricName: string,
  unit: string,
  observedLabel: string,
  baselineLabel: string
): CalculationOutput {
  const formula = '((Observed Value - Baseline Value) / Baseline Value) × 100';

  if (!Number.isFinite(observedValue) || !Number.isFinite(baselineValue)) {
    return {
      valid: false,
      formula,
      valuesUsed: 'Invalid numerical input',
      resultText: 'Error',
      numericResult: null,
      explanation: 'Please provide valid numbers for both observed and baseline values.',
      error: 'Numerical inputs must be valid numbers.',
    };
  }

  if (baselineValue === 0) {
    return {
      valid: false,
      formula,
      valuesUsed: `Observed = ${observedValue} ${unit}, Baseline = 0 ${unit}`,
      resultText: 'Undefined (Division by zero)',
      numericResult: null,
      explanation: 'The baseline value cannot be 0 because dividing by zero is mathematically undefined.',
      error: 'Baseline value must be non-zero.',
    };
  }

  const diffPct = ((observedValue - baselineValue) / baselineValue) * 100;
  const rounded = Number(diffPct.toFixed(1));
  const sign = rounded > 0 ? '+' : '';
  const direction =
    rounded > 0
      ? `${Math.abs(rounded)}% higher than`
      : rounded < 0
      ? `${Math.abs(rounded)}% lower than`
      : 'equal to';

  return {
    valid: true,
    formula,
    valuesUsed: `((${observedValue.toLocaleString()} - ${baselineValue.toLocaleString()}) / ${baselineValue.toLocaleString()}) × 100`,
    resultText: `${sign}${rounded}%`,
    numericResult: rounded,
    explanation: `${observedLabel} (${observedValue.toLocaleString()} ${unit}) has a ${metricName.toLowerCase()} ${direction} ${baselineLabel} (${baselineValue.toLocaleString()} ${unit}).`,
  };
}

export function getAllocatedZoneArea(zones: ManagementZone[]): number {
  return Number(zones.reduce((sum, z) => sum + z.areaHectares, 0).toFixed(2));
}
