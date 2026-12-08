import { FieldwiseState } from '../types/fieldwise';
import { ZONE_COLORS, generateZoneStripPolygons } from '../utils/calculations';
import { evaluateRecommendationsForField } from '../utils/recommendationsEngine';

// Exact 10-hectare rectangular field polygon (~316m x 316m near Chisamba agricultural belt)
// Lat span: 0.00284 deg (~315m), Lng span: 0.00294 deg (~316m at -14.98 deg latitude) => ~10.0 ha
const SAMPLE_FIELD_BOUNDARY: [number, number][] = [
  [-14.98458, 28.24653],
  [-14.98458, 28.24947],
  [-14.98742, 28.24947],
  [-14.98742, 28.24653],
];

const SAMPLE_ZONE_CONFIG = [
  {
    id: 'sample_zone_a',
    name: 'Zone A' as const,
    areaHectares: 2,
    description: 'Healthy crop growth',
  },
  {
    id: 'sample_zone_b',
    name: 'Zone B' as const,
    areaHectares: 2,
    description: 'Weak crop growth',
  },
  {
    id: 'sample_zone_c',
    name: 'Zone C' as const,
    areaHectares: 2,
    description: 'Possible low soil moisture',
  },
  {
    id: 'sample_zone_d',
    name: 'Zone D' as const,
    areaHectares: 2,
    description: 'Uneven plant population',
  },
  {
    id: 'sample_zone_e',
    name: 'Zone E' as const,
    areaHectares: 2,
    description: 'Apparently underutilised area',
  },
];

const sampleZonePolygons = generateZoneStripPolygons(
  SAMPLE_FIELD_BOUNDARY,
  SAMPLE_ZONE_CONFIG.map((z) => ({ name: z.name, areaHectares: z.areaHectares }))
);

export function createSampleDataState(): FieldwiseState {
  const farms = [
    {
      id: 'sample_farm_1',
      name: 'FIELDWISE Demonstration Farm',
      location: 'Chisamba Agricultural Valley (14.98°S, 28.25°E)',
      ownerOrManager: 'Agronomy Research Demonstration Unit',
      notes: 'Preloaded university prototype demonstration farm illustrating 5-zone maize field monitoring.',
      createdAt: '2026-10-10T08:00:00.000Z',
      isSample: true,
    },
  ];

  const fields = [
    {
      id: 'sample_field_1',
      farmId: 'sample_farm_1',
      name: 'Field 01',
      cropType: 'Maize',
      plantingDate: '2026-10-15',
      areaHectares: 10,
      soilType: 'Clay Loam',
      irrigationMethod: 'Center Pivot',
      center: [-14.986, 28.248] as [number, number],
      boundary: SAMPLE_FIELD_BOUNDARY,
      createdAt: '2026-10-15T08:00:00.000Z',
      isSample: true,
    },
  ];

  const zones = SAMPLE_ZONE_CONFIG.map((z) => ({
    id: z.id,
    fieldId: 'sample_field_1',
    name: z.name,
    color: ZONE_COLORS[z.name],
    areaHectares: z.areaHectares,
    description: z.description,
    polygon: sampleZonePolygons[z.name] || [],
    isSample: true,
  }));

  const observations = [
    {
      id: 'sample_obs_a',
      fieldId: 'sample_field_1',
      zoneId: 'sample_zone_a',
      date: '2026-12-01',
      growthCondition: 'Healthy' as const,
      soilMoisturePct: 62,
      plantPopulationPerHa: 60000,
      waterStress: 'None' as const,
      pestSymptoms: 'None' as const,
      cropVariation: 'Uniform' as const,
      comments: 'Dense green canopy with uniform emergence and optimal moisture.',
      createdAt: '2026-12-01T09:00:00.000Z',
      isSample: true,
    },
    {
      id: 'sample_obs_b',
      fieldId: 'sample_field_1',
      zoneId: 'sample_zone_b',
      date: '2026-12-01',
      growthCondition: 'Weak' as const,
      soilMoisturePct: 48,
      plantPopulationPerHa: 54000,
      waterStress: 'Mild' as const,
      pestSymptoms: 'None' as const,
      cropVariation: 'Moderate Variation' as const,
      comments: 'Noticeable pale green leaves and slower vegetative height compared to Zone A.',
      createdAt: '2026-12-01T09:20:00.000Z',
      isSample: true,
    },
    {
      id: 'sample_obs_c',
      fieldId: 'sample_field_1',
      zoneId: 'sample_zone_c',
      date: '2026-12-01',
      growthCondition: 'Moderate' as const,
      soilMoisturePct: 24,
      plantPopulationPerHa: 52000,
      waterStress: 'Moderate' as const,
      pestSymptoms: 'None' as const,
      cropVariation: 'Slight Variation' as const,
      comments: 'Dry topsoil surface and midday leaf rolling observed in middle-eastern section.',
      createdAt: '2026-12-01T09:40:00.000Z',
      isSample: true,
    },
    {
      id: 'sample_obs_d',
      fieldId: 'sample_field_1',
      zoneId: 'sample_zone_d',
      date: '2026-12-01',
      growthCondition: 'Moderate' as const,
      soilMoisturePct: 51,
      plantPopulationPerHa: 36000,
      waterStress: 'None' as const,
      pestSymptoms: 'Minor / Suspected' as const,
      cropVariation: 'High Variation' as const,
      comments: 'Gaps along planting rows and minor leaf feeding marks on border plants.',
      createdAt: '2026-12-01T10:00:00.000Z',
      isSample: true,
    },
    {
      id: 'sample_obs_e',
      fieldId: 'sample_field_1',
      zoneId: 'sample_zone_e',
      date: '2026-12-01',
      growthCondition: 'Poor' as const,
      soilMoisturePct: 44,
      plantPopulationPerHa: 28000,
      waterStress: 'Mild' as const,
      pestSymptoms: 'None' as const,
      cropVariation: 'High Variation' as const,
      comments: 'Apparently underutilised corner strip with bare patches and sparse maize stand.',
      createdAt: '2026-12-01T10:20:00.000Z',
      isSample: true,
    },
  ];

  const droneImages = [
    {
      id: 'sample_img_1',
      farmId: 'sample_farm_1',
      fieldId: 'sample_field_1',
      zoneId: '',
      title: 'Early Vegetative Overhead Survey',
      captureDate: '2026-11-05',
      description: 'NADIR drone flight at 80m altitude covering Field 01 (Maize V4 stage).',
      manualObservation: 'Good uniform emergence across Zones A–C; eastern edge (Zones D–E) shows lighter row density.',
      imageUrl: '/src/assets/images/drone_maize_early_season_1796723028742.jpg',
      fileName: 'drone_maize_early_season.jpg',
      createdAt: '2026-11-05T11:00:00.000Z',
      isSample: true,
    },
    {
      id: 'sample_img_2',
      farmId: 'sample_farm_1',
      fieldId: 'sample_field_1',
      zoneId: '',
      title: 'Mid-Season Canopy & Stress Survey',
      captureDate: '2026-12-02',
      description: 'Follow-up drone flight at 80m altitude to inspect canopy closure and dry patches.',
      manualObservation: 'Visible pale dry patch in central-right Zone C and persistent sparse stand in lower-right Zones D and E.',
      imageUrl: '/src/assets/images/drone_maize_mid_season_1796723028967.jpg',
      fileName: 'drone_maize_mid_season.jpg',
      createdAt: '2026-12-02T11:30:00.000Z',
      isSample: true,
    },
  ];

  const recommendations = evaluateRecommendationsForField('sample_field_1', zones, observations, []);

  return {
    farms,
    fields,
    zones,
    observations,
    droneImages,
    recommendations,
  };
}
