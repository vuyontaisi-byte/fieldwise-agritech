import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  CropGrowthCondition,
  CropObservation,
  CropVariationLevel,
  FieldwiseState,
  PestSymptomLevel,
  WaterStressLevel,
} from '../types/fieldwise';

interface CropObservationsViewProps {
  state: FieldwiseState;
  onAddObservation: (obs: Omit<CropObservation, 'id' | 'createdAt'>) => void;
  onUpdateObservation: (obs: CropObservation) => void;
  onDeleteObservation: (obsId: string) => void;
}

const GROWTH_OPTIONS: CropGrowthCondition[] = ['Healthy', 'Moderate', 'Weak', 'Poor'];
const WATER_STRESS_OPTIONS: WaterStressLevel[] = ['None', 'Mild', 'Moderate', 'Severe'];
const PEST_OPTIONS: PestSymptomLevel[] = ['None', 'Minor / Suspected', 'Moderate', 'Significant'];
const VARIATION_OPTIONS: CropVariationLevel[] = [
  'Uniform',
  'Slight Variation',
  'Moderate Variation',
  'High Variation',
];

export const CropObservationsView: React.FC<CropObservationsViewProps> = ({
  state,
  onAddObservation,
  onUpdateObservation,
  onDeleteObservation,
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

  const [editingId, setEditingId] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<string>(fieldZones[0]?.id ?? '');
  const [obsDate, setObsDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [growthCondition, setGrowthCondition] = useState<CropGrowthCondition>('Healthy');
  const [soilMoisturePct, setSoilMoisturePct] = useState<string>('52');
  const [plantPopulation, setPlantPopulation] = useState<string>('56000');
  const [waterStress, setWaterStress] = useState<WaterStressLevel>('None');
  const [pestSymptoms, setPestSymptoms] = useState<PestSymptomLevel>('None');
  const [cropVariation, setCropVariation] = useState<CropVariationLevel>('Uniform');
  const [comments, setComments] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [filterZoneId, setFilterZoneId] = useState<string>('all');

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const resetForm = () => {
    setEditingId(null);
    setZoneId(fieldZones[0]?.id ?? '');
    setObsDate(new Date().toISOString().slice(0, 10));
    setGrowthCondition('Healthy');
    setSoilMoisturePct('52');
    setPlantPopulation('56000');
    setWaterStress('None');
    setPestSymptoms('None');
    setCropVariation('Uniform');
    setComments('');
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeField) {
      setFormError('Select or register a field first.');
      return;
    }
    const targetZoneId =
      fieldZones.find((z) => z.id === zoneId)?.id ?? fieldZones[0]?.id;
    if (!targetZoneId) {
      setFormError('Create management zones for this field before recording observations.');
      return;
    }
    const moisture = parseFloat(soilMoisturePct);
    if (!Number.isFinite(moisture) || moisture < 0 || moisture > 100) {
      setFormError('Soil moisture must be between 0% and 100%.');
      return;
    }
    const pop = parseFloat(plantPopulation);
    if (!Number.isFinite(pop) || pop < 0) {
      setFormError('Plant population must be 0 or greater.');
      return;
    }
    if (!obsDate) {
      setFormError('Please select an observation date.');
      return;
    }

    if (editingId) {
      const existing = state.observations.find((o) => o.id === editingId);
      if (existing) {
        onUpdateObservation({
          ...existing,
          fieldId: activeField.id,
          zoneId: targetZoneId,
          date: obsDate,
          growthCondition,
          soilMoisturePct: Number(moisture.toFixed(1)),
          plantPopulationPerHa: Math.round(pop),
          waterStress,
          pestSymptoms,
          cropVariation,
          comments: comments.trim(),
          isSample: false,
        });
        showToast('Updated crop observation and refreshed recommendations.');
      }
    } else {
      onAddObservation({
        fieldId: activeField.id,
        zoneId: targetZoneId,
        date: obsDate,
        growthCondition,
        soilMoisturePct: Number(moisture.toFixed(1)),
        plantPopulationPerHa: Math.round(pop),
        waterStress,
        pestSymptoms,
        cropVariation,
        comments: comments.trim(),
      });
      showToast('Saved crop observation and updated recommendations.');
    }
    resetForm();
  };

  const startEdit = (obs: CropObservation) => {
    setEditingId(obs.id);
    setSelectedFieldId(obs.fieldId);
    setZoneId(obs.zoneId);
    setObsDate(obs.date);
    setGrowthCondition(obs.growthCondition);
    setSoilMoisturePct(String(obs.soilMoisturePct));
    setPlantPopulation(String(obs.plantPopulationPerHa));
    setWaterStress(obs.waterStress);
    setPestSymptoms(obs.pestSymptoms);
    setCropVariation(obs.cropVariation);
    setComments(obs.comments);
    setFormError('');
  };

  const visibleObservations = useMemo(() => {
    if (!activeField) return [];
    return state.observations
      .filter((o) => o.fieldId === activeField.id)
      .filter((o) => (filterZoneId === 'all' ? true : o.zoneId === filterZoneId))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [state.observations, activeField, filterZoneId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Field Scouting · Zone-Level Agronomic Records
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Crop Observations
          </h1>
        </div>

        {state.fields.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="obs-field-select" className="text-xs font-semibold text-green-900">
              Field:
            </label>
            <select
              id="obs-field-select"
              value={activeField?.id ?? ''}
              onChange={(e) => {
                setSelectedFieldId(e.target.value);
                setFilterZoneId('all');
                setZoneId('');
                setEditingId(null);
              }}
              className="rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-medium text-green-950 focus:border-green-700 focus:outline-none"
            >
              {state.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.cropType})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-green-300 bg-green-50 px-4 py-2.5 text-sm font-medium text-green-900"
        >
          <CheckCircle2 className="h-4 w-4 text-green-700 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {!activeField ? (
        <div className="rounded-xl border border-green-200 bg-white p-8 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-green-700/60" />
          <p className="mt-2 text-sm font-medium text-green-950">No fields registered</p>
          <p className="mt-1 text-xs text-green-800/75">
            Register a farm and field first to begin recording observations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Observation Entry Form */}
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-5 rounded-xl border border-green-200/80 bg-white p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                {editingId ? 'Edit Observation' : 'Record Zone Observation'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-medium text-green-800 hover:underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="obs-zone" className="block text-xs font-semibold text-green-900">
                  Management Zone *
                </label>
                <select
                  id="obs-zone"
                  value={fieldZones.find((z) => z.id === zoneId)?.id ?? fieldZones[0]?.id ?? ''}
                  onChange={(e) => setZoneId(e.target.value)}
                  disabled={fieldZones.length === 0}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950"
                >
                  {fieldZones.length === 0 ? (
                    <option value="">No zones in this field</option>
                  ) : (
                    fieldZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.areaHectares} ha)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="obs-date" className="block text-xs font-semibold text-green-900">
                  Observation Date *
                </label>
                <input
                  id="obs-date"
                  type="date"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950"
                />
              </div>

              <div>
                <label htmlFor="obs-growth" className="block text-xs font-semibold text-green-900">
                  Crop Growth Condition
                </label>
                <select
                  id="obs-growth"
                  value={growthCondition}
                  onChange={(e) => setGrowthCondition(e.target.value as CropGrowthCondition)}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950"
                >
                  {GROWTH_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="obs-moisture" className="block text-xs font-semibold text-green-900">
                  Soil Moisture (%) *
                </label>
                <input
                  id="obs-moisture"
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={soilMoisturePct}
                  onChange={(e) => setSoilMoisturePct(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 font-mono text-sm tabular-nums text-green-950"
                />
              </div>

              <div>
                <label htmlFor="obs-pop" className="block text-xs font-semibold text-green-900">
                  Plant Population (plants/ha) *
                </label>
                <input
                  id="obs-pop"
                  type="number"
                  step="500"
                  min="0"
                  value={plantPopulation}
                  onChange={(e) => setPlantPopulation(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 font-mono text-sm tabular-nums text-green-950"
                />
              </div>

              <div>
                <label htmlFor="obs-stress" className="block text-xs font-semibold text-green-900">
                  Visible Water Stress
                </label>
                <select
                  id="obs-stress"
                  value={waterStress}
                  onChange={(e) => setWaterStress(e.target.value as WaterStressLevel)}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950"
                >
                  {WATER_STRESS_OPTIONS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="obs-pest" className="block text-xs font-semibold text-green-900">
                  Pest / Disease Symptoms
                </label>
                <select
                  id="obs-pest"
                  value={pestSymptoms}
                  onChange={(e) => setPestSymptoms(e.target.value as PestSymptomLevel)}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950"
                >
                  {PEST_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="obs-variation" className="block text-xs font-semibold text-green-900">
                  Crop Variation
                </label>
                <select
                  id="obs-variation"
                  value={cropVariation}
                  onChange={(e) => setCropVariation(e.target.value as CropVariationLevel)}
                  className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950"
                >
                  {VARIATION_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="obs-comments" className="block text-xs font-semibold text-green-900">
                  Additional Comments
                </label>
                <textarea
                  id="obs-comments"
                  rows={2}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Field notes, visual indicators, soil condition..."
                  className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={fieldZones.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {editingId ? 'Save Observation Changes' : 'Save Crop Observation'}
            </button>
          </form>

          {/* Recorded Observations List */}
          <div className="xl:col-span-7 rounded-xl border border-green-200/80 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-green-100 px-5 py-4">
              <h2 className="text-base font-semibold text-green-950">
                Recorded Observations ({visibleObservations.length})
              </h2>
              <select
                aria-label="Filter observations by zone"
                value={filterZoneId}
                onChange={(e) => setFilterZoneId(e.target.value)}
                className="rounded-lg border border-green-200 bg-green-50/40 px-2.5 py-1.5 text-xs font-medium text-green-950"
              >
                <option value="all">All Zones</option>
                {fieldZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            {visibleObservations.length === 0 ? (
              <div className="p-8 text-center text-sm text-green-800/75">
                No observations recorded for this filter yet.
              </div>
            ) : (
              <div className="divide-y divide-green-100">
                {visibleObservations.map((obs) => {
                  const zone = fieldZones.find((z) => z.id === obs.zoneId);
                  return (
                    <div key={obs.id} className="p-4 hover:bg-green-50/30 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="inline-block h-3 w-3 rounded-sm"
                              style={{ backgroundColor: zone?.color ?? '#15803d' }}
                            />
                            <span className="font-semibold text-green-950">
                              {zone?.name ?? 'Unknown Zone'}
                            </span>
                            <span className="text-xs text-green-800/70">·</span>
                            <span className="font-mono text-xs tabular-nums text-green-900">
                              {obs.date}
                            </span>
                            {obs.isSample && (
                              <span className="rounded border border-amber-300 bg-amber-100 px-1 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                SAMPLE
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEdit(obs)}
                            className="inline-flex items-center gap-1 rounded border border-green-200 bg-white px-2 py-1 text-xs font-medium text-green-900 hover:bg-green-50"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteObservation(obs.id);
                              showToast('Observation deleted.');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
                        <div>
                          <span className="text-green-800/70">Growth: </span>
                          <span className="font-semibold text-green-950">
                            {obs.growthCondition}
                          </span>
                        </div>
                        <div>
                          <span className="text-green-800/70">Moisture: </span>
                          <span className="font-mono font-semibold tabular-nums text-green-950">
                            {obs.soilMoisturePct}%
                          </span>
                        </div>
                        <div>
                          <span className="text-green-800/70">Population: </span>
                          <span className="font-mono font-semibold tabular-nums text-green-950">
                            {obs.plantPopulationPerHa.toLocaleString()}/ha
                          </span>
                        </div>
                        <div>
                          <span className="text-green-800/70">Water Stress: </span>
                          <span className="font-medium text-green-950">{obs.waterStress}</span>
                        </div>
                        <div>
                          <span className="text-green-800/70">Pest/Disease: </span>
                          <span className="font-medium text-green-950">{obs.pestSymptoms}</span>
                        </div>
                        <div>
                          <span className="text-green-800/70">Variation: </span>
                          <span className="font-medium text-green-950">{obs.cropVariation}</span>
                        </div>
                      </div>

                      {obs.comments && (
                        <p className="text-xs text-green-900/80">{obs.comments}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
