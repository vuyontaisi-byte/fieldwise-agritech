import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { FieldwiseState } from '../types/fieldwise';
import {
  calculateAverageObservation,
  calculatePercentageDifference,
  calculateZonePercentage,
} from '../utils/calculations';
import { ChartCanvas } from './ChartCanvas';

interface MathematicalAnalysisViewProps {
  state: FieldwiseState;
}

export const MathematicalAnalysisView: React.FC<MathematicalAnalysisViewProps> = ({
  state,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(state.fields[0]?.id ?? '');
  const activeField =
    state.fields.find((f) => f.id === selectedFieldId) ?? state.fields[0];

  const fieldZones = useMemo(
    () =>
      activeField
        ? state.zones
            .filter((z) => z.fieldId === activeField.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [state.zones, activeField]
  );

  // Latest observation per zone
  const zoneLatestObs = useMemo(() => {
    return fieldZones.map((zone) => {
      const obs = state.observations
        .filter((o) => o.zoneId === zone.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
      return { zone, obs };
    });
  }, [fieldZones, state.observations]);

  const fieldObservations = useMemo(
    () => (activeField ? state.observations.filter((o) => o.fieldId === activeField.id) : []),
    [state.observations, activeField]
  );

  // Averages across field observations
  const avgMoisture = useMemo(
    () =>
      calculateAverageObservation(
        fieldObservations.map((o) => o.soilMoisturePct),
        'Soil Moisture',
        '%'
      ),
    [fieldObservations]
  );

  const avgPopulation = useMemo(
    () =>
      calculateAverageObservation(
        fieldObservations.map((o) => o.plantPopulationPerHa),
        'Plant Population',
        'plants/ha'
      ),
    [fieldObservations]
  );

  // Interactive Percentage Difference comparison controls
  const [diffMetric, setDiffMetric] = useState<'moisture' | 'population'>('moisture');
  const [observedZoneId, setObservedZoneId] = useState<string>(
    fieldZones[2]?.id ?? fieldZones[0]?.id ?? ''
  );
  const [baselineMode, setBaselineMode] = useState<'field_avg' | 'zone_a' | 'custom'>('zone_a');
  const [customBaseline, setCustomBaseline] = useState<string>('60');

  // Interactive Custom Zone % Calculator (for live verification / what-if math)
  const [customZoneArea, setCustomZoneArea] = useState<string>('2');
  const [customFieldArea, setCustomFieldArea] = useState<string>('10');

  const customZoneCalc = useMemo(
    () =>
      calculateZonePercentage(
        'Selected Zone',
        parseFloat(customZoneArea),
        parseFloat(customFieldArea)
      ),
    [customZoneArea, customFieldArea]
  );

  const activeObservedEntry =
    zoneLatestObs.find((item) => item.zone.id === observedZoneId) ?? zoneLatestObs[0];

  const zoneAEntry =
    zoneLatestObs.find((item) => item.zone.name === 'Zone A') ?? zoneLatestObs[0];

  const baselineDetails = useMemo(() => {
    if (baselineMode === 'field_avg') {
      const val =
        diffMetric === 'moisture'
          ? avgMoisture.numericResult ?? 0
          : avgPopulation.numericResult ?? 0;
      return { value: val, label: 'Field Average' };
    }
    if (baselineMode === 'zone_a' && zoneAEntry?.obs) {
      const val =
        diffMetric === 'moisture'
          ? zoneAEntry.obs.soilMoisturePct
          : zoneAEntry.obs.plantPopulationPerHa;
      return { value: val, label: `${zoneAEntry.zone.name} (Healthy Baseline)` };
    }
    return {
      value: parseFloat(customBaseline),
      label: 'Custom Baseline',
    };
  }, [baselineMode, diffMetric, avgMoisture, avgPopulation, zoneAEntry, customBaseline]);

  const interactiveDiffCalc = useMemo(() => {
    if (!activeObservedEntry?.obs) {
      return calculatePercentageDifference(
        0,
        baselineDetails.value,
        diffMetric === 'moisture' ? 'Soil Moisture' : 'Plant Population',
        diffMetric === 'moisture' ? '%' : 'plants/ha',
        activeObservedEntry?.zone.name ?? 'Zone',
        baselineDetails.label
      );
    }
    const observedVal =
      diffMetric === 'moisture'
        ? activeObservedEntry.obs.soilMoisturePct
        : activeObservedEntry.obs.plantPopulationPerHa;
    return calculatePercentageDifference(
      observedVal,
      baselineDetails.value,
      diffMetric === 'moisture' ? 'Soil Moisture' : 'Plant Population',
      diffMetric === 'moisture' ? '%' : 'plants/ha',
      activeObservedEntry.zone.name,
      baselineDetails.label
    );
  }, [activeObservedEntry, baselineDetails, diffMetric]);

  const comparisonChartConfig = useMemo(() => {
    return {
      type: 'bar' as const,
      data: {
        labels: zoneLatestObs.map((item) => item.zone.name),
        datasets: [
          {
            label: 'Soil Moisture (%)',
            data: zoneLatestObs.map((item) => item.obs?.soilMoisturePct ?? 0),
            backgroundColor: '#15803d',
            yAxisID: 'y',
            borderRadius: 5,
            maxBarThickness: 30,
          },
          {
            label: 'Plant Population (plants/ha)',
            data: zoneLatestObs.map((item) => item.obs?.plantPopulationPerHa ?? 0),
            backgroundColor: '#0284c7',
            yAxisID: 'y1',
            borderRadius: 5,
            maxBarThickness: 30,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom' as const },
        },
        scales: {
          y: {
            type: 'linear' as const,
            position: 'left' as const,
            beginAtZero: true,
            max: 100,
            title: { display: true, text: 'Soil Moisture (%)' },
          },
          y1: {
            type: 'linear' as const,
            position: 'right' as const,
            beginAtZero: true,
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Plant Population (plants/ha)' },
          },
        },
      },
    };
  }, [zoneLatestObs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Quantitative Agronomy · Transparent Step-by-Step Formulas
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Mathematical Analysis
          </h1>
        </div>

        {state.fields.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="math-field-select" className="text-xs font-semibold text-green-900">
              Field:
            </label>
            <select
              id="math-field-select"
              value={activeField?.id ?? ''}
              onChange={(e) => setSelectedFieldId(e.target.value)}
              className="rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-medium text-green-950"
            >
              {state.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.cropType} · {f.areaHectares} ha)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!activeField ? (
        <div className="rounded-xl border border-green-200 bg-white p-8 text-center text-sm text-green-800/80">
          <Calculator className="mx-auto mb-2 h-8 w-8 text-green-700/60" />
          Register a field and zones to view mathematical calculations.
        </div>
      ) : (
        <>
          {/* Section A: Zone Area Percentage Calculations */}
          <section className="rounded-xl border border-green-200/80 bg-white p-5 space-y-4">
            <div className="border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                A. Percentage of Field Occupied by Each Zone
              </h2>
              <p className="mt-1 font-mono text-xs text-green-900">
                Formula: (Zone Area / Total Field Area) × 100
              </p>
            </div>

            {fieldZones.length === 0 ? (
              <p className="text-xs text-green-800/75">
                No management zones found for {activeField.name}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-green-100 text-xs font-medium text-green-800/75">
                      <th className="py-2 pr-3">Zone</th>
                      <th className="py-2 pr-3">Values Substituted</th>
                      <th className="py-2 pr-3 text-right">Result</th>
                      <th className="py-2">Plain-Language Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-green-50">
                    {fieldZones.map((z) => {
                      const calc = calculateZonePercentage(
                        z.name,
                        z.areaHectares,
                        activeField.areaHectares
                      );
                      return (
                        <tr key={z.id} className="hover:bg-green-50/30">
                          <td className="py-3 pr-3 font-semibold text-green-950 whitespace-nowrap">
                            <span
                              className="mr-2 inline-block h-3 w-3 rounded-sm align-middle"
                              style={{ backgroundColor: z.color }}
                            />
                            {z.name}
                          </td>
                          <td className="py-3 pr-3 font-mono text-xs tabular-nums text-green-900">
                            {calc.valuesUsed}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono text-sm font-bold tabular-nums text-green-950">
                            {calc.resultText}
                          </td>
                          <td className="py-3 text-xs text-green-900/85">{calc.explanation}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Interactive What-If Calculator */}
            <div className="rounded-lg border border-green-200 bg-green-50/50 p-4 space-y-2">
              <div className="text-xs font-semibold text-green-950">
                Interactive Zone Area Calculator (with division-by-zero protection)
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className="text-green-900">Zone Area (ha):</span>
                  <input
                    type="number"
                    step="0.1"
                    value={customZoneArea}
                    onChange={(e) => setCustomZoneArea(e.target.value)}
                    className="w-20 rounded border border-green-200 bg-white px-2 py-1 font-mono tabular-nums"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-green-900">Total Field Area (ha):</span>
                  <input
                    type="number"
                    step="0.1"
                    value={customFieldArea}
                    onChange={(e) => setCustomFieldArea(e.target.value)}
                    className="w-20 rounded border border-green-200 bg-white px-2 py-1 font-mono tabular-nums"
                  />
                </label>
                <span className="font-mono text-green-950">
                  {customZoneCalc.valuesUsed} = <strong>{customZoneCalc.resultText}</strong>
                </span>
              </div>
              <p className={`text-xs ${customZoneCalc.valid ? 'text-green-900' : 'text-red-700 font-medium'}`}>
                {customZoneCalc.explanation}
              </p>
            </div>
          </section>

          {/* Section B: Average Observations */}
          <section className="rounded-xl border border-green-200/80 bg-white p-5 space-y-4">
            <div className="border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                B. Average Observation Calculations
              </h2>
              <p className="mt-1 font-mono text-xs text-green-900">
                Formula: Sum of observations / Number of observations
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[
                { title: 'Average Soil Moisture', calc: avgMoisture },
                { title: 'Average Plant Population', calc: avgPopulation },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-green-200 bg-green-50/30 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-green-950">{item.title}</h3>
                    <span className="font-mono text-lg font-bold tabular-nums text-green-900">
                      {item.calc.resultText}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-green-900/85 break-words">
                    Values: {item.calc.valuesUsed}
                  </div>
                  <p className="text-xs text-green-900/85">{item.calc.explanation}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section C: Percentage Difference */}
          <section className="rounded-xl border border-green-200/80 bg-white p-5 space-y-4">
            <div className="border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                C. Percentage Difference Analysis
              </h2>
              <p className="mt-1 font-mono text-xs text-green-900">
                Formula: ((Observed Value - Baseline Value) / Baseline Value) × 100
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="diff-metric" className="block text-xs font-semibold text-green-900">
                  Metric
                </label>
                <select
                  id="diff-metric"
                  value={diffMetric}
                  onChange={(e) => {
                    const next = e.target.value as 'moisture' | 'population';
                    setDiffMetric(next);
                    setCustomBaseline(next === 'moisture' ? '60' : '60000');
                  }}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs font-medium text-green-950"
                >
                  <option value="moisture">Soil Moisture (%)</option>
                  <option value="population">Plant Population (plants/ha)</option>
                </select>
              </div>

              <div>
                <label htmlFor="diff-zone" className="block text-xs font-semibold text-green-900">
                  Observed Zone
                </label>
                <select
                  id="diff-zone"
                  value={activeObservedEntry?.zone.id ?? ''}
                  onChange={(e) => setObservedZoneId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs font-medium text-green-950"
                >
                  {zoneLatestObs.map((item) => (
                    <option key={item.zone.id} value={item.zone.id}>
                      {item.zone.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="diff-baseline" className="block text-xs font-semibold text-green-900">
                  Baseline Reference
                </label>
                <select
                  id="diff-baseline"
                  value={baselineMode}
                  onChange={(e) =>
                    setBaselineMode(e.target.value as 'field_avg' | 'zone_a' | 'custom')
                  }
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs font-medium text-green-950"
                >
                  <option value="zone_a">Zone A (Healthy Baseline)</option>
                  <option value="field_avg">Field Average</option>
                  <option value="custom">Custom Baseline Value</option>
                </select>
              </div>

              {baselineMode === 'custom' && (
                <div>
                  <label htmlFor="diff-custom" className="block text-xs font-semibold text-green-900">
                    Custom Baseline ({diffMetric === 'moisture' ? '%' : 'plants/ha'})
                  </label>
                  <input
                    id="diff-custom"
                    type="number"
                    value={customBaseline}
                    onChange={(e) => setCustomBaseline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 font-mono text-xs tabular-nums text-green-950"
                  />
                </div>
              )}
            </div>

            <div className="rounded-lg border border-green-200 bg-green-50/40 p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-green-900">
                  {interactiveDiffCalc.valuesUsed}
                </span>
                <span className="font-mono text-lg font-bold tabular-nums text-green-950">
                  {interactiveDiffCalc.resultText}
                </span>
              </div>
              <p className={`text-xs ${interactiveDiffCalc.valid ? 'text-green-900' : 'text-red-700 font-medium'}`}>
                {interactiveDiffCalc.explanation}
              </p>
            </div>
          </section>

          {/* Section D: Zone Comparison (Soil Moisture & Plant Population) */}
          <section className="rounded-xl border border-green-200/80 bg-white p-5 space-y-5">
            <div className="border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                D. Zone Comparison: Soil Moisture &amp; Plant Population
              </h2>
              <p className="text-xs text-green-800/75">
                Compares each zone&apos;s latest recorded moisture and plant population against the field average.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-green-100 text-xs font-medium text-green-800/75">
                      <th className="py-2 pr-3">Zone</th>
                      <th className="py-2 pr-3 text-right">Moisture</th>
                      <th className="py-2 pr-3 text-right">vs Avg</th>
                      <th className="py-2 pr-3 text-right">Population</th>
                      <th className="py-2 text-right">vs Avg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-green-50">
                    {zoneLatestObs.map(({ zone, obs }) => {
                      const mDiff =
                        obs && avgMoisture.numericResult
                          ? calculatePercentageDifference(
                              obs.soilMoisturePct,
                              avgMoisture.numericResult,
                              'Soil Moisture',
                              '%',
                              zone.name,
                              'Field Avg'
                            )
                          : null;
                      const pDiff =
                        obs && avgPopulation.numericResult
                          ? calculatePercentageDifference(
                              obs.plantPopulationPerHa,
                              avgPopulation.numericResult,
                              'Plant Population',
                              'plants/ha',
                              zone.name,
                              'Field Avg'
                            )
                          : null;

                      return (
                        <tr key={zone.id} className="hover:bg-green-50/30">
                          <td className="py-2.5 pr-3 font-semibold text-green-950 whitespace-nowrap">
                            <span
                              className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                              style={{ backgroundColor: zone.color }}
                            />
                            {zone.name}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-green-950">
                            {obs ? `${obs.soilMoisturePct}%` : '—'}
                          </td>
                          <td
                            className={`py-2.5 pr-3 text-right font-mono text-xs font-semibold tabular-nums ${
                              mDiff?.numericResult !== null &&
                              mDiff?.numericResult !== undefined &&
                              mDiff.numericResult < -10
                                ? 'text-red-700'
                                : 'text-green-900'
                            }`}
                          >
                            {mDiff?.valid ? mDiff.resultText : '—'}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-green-950">
                            {obs ? obs.plantPopulationPerHa.toLocaleString() : '—'}
                          </td>
                          <td
                            className={`py-2.5 text-right font-mono text-xs font-semibold tabular-nums ${
                              pDiff?.numericResult !== null &&
                              pDiff?.numericResult !== undefined &&
                              pDiff.numericResult < -10
                                ? 'text-red-700'
                                : 'text-green-900'
                            }`}
                          >
                            {pDiff?.valid ? pDiff.resultText : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <ChartCanvas
                  config={comparisonChartConfig}
                  heightClass="h-64"
                  ariaLabel="Dual-axis comparison chart of soil moisture and plant population across zones"
                />
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
