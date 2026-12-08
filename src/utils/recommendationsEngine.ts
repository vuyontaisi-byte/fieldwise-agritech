import {
  CropObservation,
  ManagementZone,
  Recommendation,
  RecommendationPriority,
} from '../types/fieldwise';

/**
 * Simple deterministic rule-based recommendation engine.
 * Evaluates latest observation per zone and produces non-prescriptive,
 * practical agricultural management recommendations.
 */
export function evaluateRecommendationsForField(
  fieldId: string,
  zones: ManagementZone[],
  observations: CropObservation[],
  existingRecommendations: Recommendation[]
): Recommendation[] {
  const fieldZones = zones.filter((z) => z.fieldId === fieldId);
  const fieldObs = observations.filter((o) => o.fieldId === fieldId);

  // Average plant population across available observations in the field for relative comparison
  const avgPopulation =
    fieldObs.length > 0
      ? fieldObs.reduce((sum, o) => sum + o.plantPopulationPerHa, 0) / fieldObs.length
      : 0;

  const generated: Recommendation[] = [];
  const now = new Date().toISOString();

  for (const zone of fieldZones) {
    // Get most recent observation for this zone
    const zoneObs = fieldObs
      .filter((o) => o.zoneId === zone.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const latest = zoneObs[0];

    const addRule = (
      ruleKey: string,
      reason: string,
      suggestedAction: string,
      priority: RecommendationPriority,
      isSampleFlag?: boolean
    ) => {
      const existing = existingRecommendations.find(
        (r) => r.fieldId === fieldId && r.zoneId === zone.id && r.ruleKey === ruleKey
      );

      generated.push({
        id: existing?.id ?? `rec_${fieldId}_${zone.id}_${ruleKey}`,
        fieldId,
        zoneId: zone.id,
        zoneName: zone.name,
        reason,
        suggestedAction,
        priority: existing ? existing.priority : priority,
        status: existing ? existing.status : 'Pending',
        source: 'Rule Engine',
        ruleKey,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        isSample: existing?.isSample ?? isSampleFlag,
      });
    };

    if (latest) {
      // Rule 1: Low soil moisture or water stress
      if (
        latest.soilMoisturePct < 35 ||
        latest.waterStress === 'Moderate' ||
        latest.waterStress === 'Severe'
      ) {
        const isCritical = latest.soilMoisturePct < 28 || latest.waterStress === 'Severe';
        addRule(
          'low_moisture',
          `Low soil moisture (${latest.soilMoisturePct}%) and ${latest.waterStress.toLowerCase()} water stress recorded on ${latest.date}.`,
          'Check irrigation uniformity, scheduling, and topsoil moisture conditions in this zone.',
          isCritical ? 'High' : 'Medium',
          latest.isSample
        );
      }

      // Rule 2: Weak or poor crop growth
      if (latest.growthCondition === 'Weak' || latest.growthCondition === 'Poor') {
        addRule(
          'weak_growth',
          `${latest.growthCondition} crop growth condition observed on ${latest.date}.`,
          'Conduct further physical investigation of the affected zone (check drainage, root development, and soil structure).',
          latest.growthCondition === 'Poor' ? 'High' : 'Medium',
          latest.isSample
        );
      }

      // Rule 3: Low or uneven plant population
      if (
        latest.plantPopulationPerHa < 45000 ||
        latest.cropVariation === 'High Variation' ||
        (avgPopulation > 0 && latest.plantPopulationPerHa < avgPopulation * 0.8)
      ) {
        addRule(
          'low_population',
          `Low or uneven plant population (${latest.plantPopulationPerHa.toLocaleString()} plants/ha; ${latest.cropVariation.toLowerCase()}).`,
          'Check planting gaps, seed germination uniformity, and early crop establishment across rows.',
          latest.plantPopulationPerHa < 35000 ? 'High' : 'Medium',
          latest.isSample
        );
      }

      // Rule 4: Visible pest or disease symptoms
      if (latest.pestSymptoms !== 'None') {
        addRule(
          'pest_symptoms',
          `${latest.pestSymptoms} pest or disease symptoms noted during field inspection on ${latest.date}.`,
          'Perform detailed physical inspection and consult a qualified agricultural extension officer before taking intervention steps.',
          latest.pestSymptoms === 'Significant' || latest.pestSymptoms === 'Moderate'
            ? 'High'
            : 'Medium',
          latest.isSample
        );
      }
    }

    // Rule 5: Underutilised zone description check (when no higher-severity observation rule already covers it or as land prep advice)
    if (
      zone.description.toLowerCase().includes('underutilised') ||
      zone.description.toLowerCase().includes('underutilized')
    ) {
      addRule(
        'underutilised_area',
        `Zone marked as "${zone.description}" covering ${zone.areaHectares} ha.`,
        'Review field boundary utilisation, land preparation, and soil condition to bring this zone into full production.',
        'Low',
        zone.isSample
      );
    }
  }

  // Keep any manual recommendations or recommendations for other fields
  const manualForField = existingRecommendations.filter(
    (r) => r.fieldId === fieldId && r.source === 'Manual'
  );
  const otherFields = existingRecommendations.filter((r) => r.fieldId !== fieldId);

  return [...otherFields, ...generated, ...manualForField];
}
