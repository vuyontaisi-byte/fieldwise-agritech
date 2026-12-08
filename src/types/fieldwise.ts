export type NavSection =
  | 'dashboard'
  | 'farms'
  | 'mapping'
  | 'zones'
  | 'observations'
  | 'analysis'
  | 'drone'
  | 'recommendations'
  | 'reports';

export type LatLngTuple = [number, number]; // [latitude, longitude]

export type CropGrowthCondition = 'Healthy' | 'Moderate' | 'Weak' | 'Poor';
export type WaterStressLevel = 'None' | 'Mild' | 'Moderate' | 'Severe';
export type PestSymptomLevel = 'None' | 'Minor / Suspected' | 'Moderate' | 'Significant';
export type CropVariationLevel = 'Uniform' | 'Slight Variation' | 'Moderate Variation' | 'High Variation';

export type RecommendationPriority = 'Low' | 'Medium' | 'High';
export type RecommendationStatus = 'Pending' | 'Investigated' | 'Resolved';

export type ZoneName = 'Zone A' | 'Zone B' | 'Zone C' | 'Zone D' | 'Zone E';

export interface Farm {
  id: string;
  name: string;
  location: string;
  ownerOrManager?: string;
  notes?: string;
  createdAt: string;
  isSample?: boolean;
}

export interface Field {
  id: string;
  farmId: string;
  name: string;
  cropType: string;
  plantingDate: string;
  areaHectares: number;
  soilType: string;
  irrigationMethod: string;
  center: LatLngTuple;
  boundary: LatLngTuple[]; // Polygon coordinates
  createdAt: string;
  isSample?: boolean;
}

export interface ManagementZone {
  id: string;
  fieldId: string;
  name: ZoneName;
  color: string;
  areaHectares: number;
  description: string;
  polygon: LatLngTuple[];
  isSample?: boolean;
}

export interface CropObservation {
  id: string;
  fieldId: string;
  zoneId: string;
  date: string;
  growthCondition: CropGrowthCondition;
  soilMoisturePct: number;
  plantPopulationPerHa: number;
  waterStress: WaterStressLevel;
  pestSymptoms: PestSymptomLevel;
  cropVariation: CropVariationLevel;
  comments: string;
  createdAt: string;
  isSample?: boolean;
}

export interface DroneImage {
  id: string;
  farmId: string;
  fieldId: string;
  zoneId?: string;
  title: string;
  captureDate: string;
  description: string;
  manualObservation: string;
  imageUrl: string; // Data URL or bundled asset path
  fileName: string;
  createdAt: string;
  isSample?: boolean;
}

export interface Recommendation {
  id: string;
  fieldId: string;
  zoneId: string;
  zoneName: string;
  reason: string;
  suggestedAction: string;
  priority: RecommendationPriority;
  status: RecommendationStatus;
  source: 'Rule Engine' | 'Manual';
  ruleKey?: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface FieldwiseState {
  farms: Farm[];
  fields: Field[];
  zones: ManagementZone[];
  observations: CropObservation[];
  droneImages: DroneImage[];
  recommendations: Recommendation[];
}
