import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Layers,
  MapPin,
  Plus,
  Sprout,
  Trash2,
} from 'lucide-react';
import { Farm, Field, FieldwiseState, NavSection } from '../types/fieldwise';

interface FarmManagementViewProps {
  state: FieldwiseState;
  onAddFarm: (farm: Omit<Farm, 'id' | 'createdAt'>) => void;
  onUpdateFarm: (farm: Farm) => void;
  onDeleteFarm: (farmId: string) => void;
  onAddField: (field: Omit<Field, 'id' | 'createdAt'>) => void;
  onUpdateField: (field: Field) => void;
  onDeleteField: (fieldId: string) => void;
  onOpenFieldInSection: (fieldId: string, section: NavSection) => void;
}

const SOIL_TYPES = ['Clay Loam', 'Sandy Loam', 'Loam', 'Silty Clay', 'Sandy', 'Peat / Organic'];
const IRRIGATION_METHODS = [
  'Center Pivot',
  'Drip Irrigation',
  'Rain-fed',
  'Sprinkler',
  'Furrow / Flood',
];

export const FarmManagementView: React.FC<FarmManagementViewProps> = ({
  state,
  onAddFarm,
  onUpdateFarm,
  onDeleteFarm,
  onAddField,
  onUpdateField,
  onDeleteField,
  onOpenFieldInSection,
}) => {
  // Farm form state
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [farmName, setFarmName] = useState('');
  const [farmLocation, setFarmLocation] = useState('');
  const [farmOwner, setFarmOwner] = useState('');
  const [farmNotes, setFarmNotes] = useState('');
  const [farmError, setFarmError] = useState('');

  // Field form state
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [selectedFarmId, setSelectedFarmId] = useState<string>(state.farms[0]?.id ?? '');
  const [fieldName, setFieldName] = useState('');
  const [cropType, setCropType] = useState('Maize');
  const [plantingDate, setPlantingDate] = useState('2026-11-01');
  const [areaHectares, setAreaHectares] = useState('10');
  const [soilType, setSoilType] = useState('Clay Loam');
  const [irrigationMethod, setIrrigationMethod] = useState('Center Pivot');
  const [fieldError, setFieldError] = useState('');

  const [statusMessage, setStatusMessage] = useState('');
  const [confirmDeleteFarmId, setConfirmDeleteFarmId] = useState<string | null>(null);
  const [confirmDeleteFieldId, setConfirmDeleteFieldId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const resetFarmForm = () => {
    setEditingFarmId(null);
    setFarmName('');
    setFarmLocation('');
    setFarmOwner('');
    setFarmNotes('');
    setFarmError('');
  };

  const handleFarmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmName.trim()) {
      setFarmError('Please enter a farm name.');
      return;
    }
    if (!farmLocation.trim()) {
      setFarmError('Please enter a farm location.');
      return;
    }

    if (editingFarmId) {
      const existing = state.farms.find((f) => f.id === editingFarmId);
      if (existing) {
        onUpdateFarm({
          ...existing,
          name: farmName.trim(),
          location: farmLocation.trim(),
          ownerOrManager: farmOwner.trim(),
          notes: farmNotes.trim(),
          isSample: false,
        });
        showToast(`Updated farm "${farmName.trim()}".`);
      }
    } else {
      onAddFarm({
        name: farmName.trim(),
        location: farmLocation.trim(),
        ownerOrManager: farmOwner.trim(),
        notes: farmNotes.trim(),
      });
      showToast(`Registered new farm "${farmName.trim()}".`);
    }
    resetFarmForm();
  };

  const startEditFarm = (farm: Farm) => {
    setEditingFarmId(farm.id);
    setFarmName(farm.name);
    setFarmLocation(farm.location);
    setFarmOwner(farm.ownerOrManager ?? '');
    setFarmNotes(farm.notes ?? '');
    setFarmError('');
  };

  const resetFieldForm = () => {
    setEditingFieldId(null);
    setFieldName('');
    setCropType('Maize');
    setPlantingDate('2026-11-01');
    setAreaHectares('10');
    setSoilType('Clay Loam');
    setIrrigationMethod('Center Pivot');
    setFieldError('');
  };

  const handleFieldSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetFarmId = selectedFarmId || state.farms[0]?.id;
    if (!targetFarmId) {
      setFieldError('Register at least one farm before adding a field.');
      return;
    }
    if (!fieldName.trim()) {
      setFieldError('Please enter a field name.');
      return;
    }
    if (!cropType.trim()) {
      setFieldError('Please enter a crop type.');
      return;
    }
    if (!plantingDate) {
      setFieldError('Please select a planting date.');
      return;
    }
    const parsedArea = parseFloat(areaHectares);
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setFieldError('Field area must be a positive number greater than 0 hectares.');
      return;
    }

    if (editingFieldId) {
      const existing = state.fields.find((f) => f.id === editingFieldId);
      if (existing) {
        onUpdateField({
          ...existing,
          farmId: targetFarmId,
          name: fieldName.trim(),
          cropType: cropType.trim(),
          plantingDate,
          areaHectares: Number(parsedArea.toFixed(2)),
          soilType,
          irrigationMethod,
          isSample: false,
        });
        showToast(`Updated field "${fieldName.trim()}".`);
      }
    } else {
      onAddField({
        farmId: targetFarmId,
        name: fieldName.trim(),
        cropType: cropType.trim(),
        plantingDate,
        areaHectares: Number(parsedArea.toFixed(2)),
        soilType,
        irrigationMethod,
        center: [-14.986, 28.248],
        boundary: [],
      });
      showToast(`Registered field "${fieldName.trim()}".`);
    }
    resetFieldForm();
  };

  const startEditField = (field: Field) => {
    setEditingFieldId(field.id);
    setSelectedFarmId(field.farmId);
    setFieldName(field.name);
    setCropType(field.cropType);
    setPlantingDate(field.plantingDate);
    setAreaHectares(String(field.areaHectares));
    setSoilType(field.soilType);
    setIrrigationMethod(field.irrigationMethod);
    setFieldError('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-green-800">
          Registry · Farms &amp; Agricultural Parcels
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
          Farm &amp; Field Management
        </h1>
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

      {/* Forms Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Farm Form */}
        <form
          onSubmit={handleFarmSubmit}
          className="rounded-xl border border-green-200/80 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-green-100 pb-3">
            <h2 className="text-base font-semibold text-green-950">
              {editingFarmId ? 'Edit Farm Record' : 'Register New Farm'}
            </h2>
            {editingFarmId && (
              <button
                type="button"
                onClick={resetFarmForm}
                className="text-xs font-medium text-green-800 hover:underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {farmError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {farmError}
            </div>
          )}

          <div>
            <label htmlFor="farm-name" className="block text-xs font-semibold text-green-900">
              Farm Name *
            </label>
            <input
              id="farm-name"
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder="e.g., Green Valley Agricultural Estate"
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="farm-location" className="block text-xs font-semibold text-green-900">
              Location / District *
            </label>
            <input
              id="farm-location"
              type="text"
              value={farmLocation}
              onChange={(e) => setFarmLocation(e.target.value)}
              placeholder="e.g., Chisamba District"
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="farm-owner" className="block text-xs font-semibold text-green-900">
              Farm Manager / Lead Farmer
            </label>
            <input
              id="farm-owner"
              type="text"
              value={farmOwner}
              onChange={(e) => setFarmOwner(e.target.value)}
              placeholder="Optional"
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="farm-notes" className="block text-xs font-semibold text-green-900">
              Notes
            </label>
            <textarea
              id="farm-notes"
              rows={2}
              value={farmNotes}
              onChange={(e) => setFarmNotes(e.target.value)}
              placeholder="Optional summary of farm operations"
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            {editingFarmId ? 'Save Farm Changes' : 'Register Farm'}
          </button>
        </form>

        {/* Field Form */}
        <form
          onSubmit={handleFieldSubmit}
          className="rounded-xl border border-green-200/80 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-green-100 pb-3">
            <h2 className="text-base font-semibold text-green-950">
              {editingFieldId ? 'Edit Field Record' : 'Register New Field Under Farm'}
            </h2>
            {editingFieldId && (
              <button
                type="button"
                onClick={resetFieldForm}
                className="text-xs font-medium text-green-800 hover:underline"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {fieldError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {fieldError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="field-farm" className="block text-xs font-semibold text-green-900">
                Parent Farm *
              </label>
              <select
                id="field-farm"
                value={selectedFarmId || state.farms[0]?.id || ''}
                onChange={(e) => setSelectedFarmId(e.target.value)}
                disabled={state.farms.length === 0}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none disabled:bg-gray-100"
              >
                {state.farms.length === 0 ? (
                  <option value="">No farms registered yet</option>
                ) : (
                  state.farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label htmlFor="field-name" className="block text-xs font-semibold text-green-900">
                Field Name *
              </label>
              <input
                id="field-name"
                type="text"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
                placeholder="e.g., Field 02"
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="field-crop" className="block text-xs font-semibold text-green-900">
                Crop Type *
              </label>
              <input
                id="field-crop"
                type="text"
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                placeholder="e.g., Maize, Soybeans, Wheat"
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="field-planting" className="block text-xs font-semibold text-green-900">
                Planting Date *
              </label>
              <input
                id="field-planting"
                type="date"
                value={plantingDate}
                onChange={(e) => setPlantingDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="field-area" className="block text-xs font-semibold text-green-900">
                Area (Hectares) *
              </label>
              <input
                id="field-area"
                type="number"
                step="0.01"
                min="0.1"
                value={areaHectares}
                onChange={(e) => setAreaHectares(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 font-mono text-sm tabular-nums text-green-950 focus:border-green-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="field-soil" className="block text-xs font-semibold text-green-900">
                Soil Type
              </label>
              <select
                id="field-soil"
                value={soilType}
                onChange={(e) => setSoilType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="field-irrigation" className="block text-xs font-semibold text-green-900">
                Irrigation Method
              </label>
              <select
                id="field-irrigation"
                value={irrigationMethod}
                onChange={(e) => setIrrigationMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
              >
                {IRRIGATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={state.farms.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 transition-colors disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {editingFieldId ? 'Save Field Changes' : 'Register Field'}
          </button>
        </form>
      </div>

      {/* Registered Farms & Fields List */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-green-950">
          Registered Farms &amp; Fields ({state.farms.length} Farms · {state.fields.length} Fields)
        </h2>

        {state.farms.length === 0 ? (
          <div className="rounded-xl border border-green-200 bg-white p-8 text-center">
            <Sprout className="mx-auto h-8 w-8 text-green-700/60" />
            <p className="mt-2 text-sm font-medium text-green-950">No farms registered</p>
            <p className="mt-1 text-xs text-green-800/70">
              Use the form above to register your first farm.
            </p>
          </div>
        ) : (
          state.farms.map((farm) => {
            const farmFields = state.fields.filter((f) => f.farmId === farm.id);
            return (
              <div
                key={farm.id}
                className="rounded-xl border border-green-200/80 bg-white overflow-hidden"
              >
                {/* Farm Header */}
                <div className="flex flex-col gap-3 border-b border-green-100 bg-green-50/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-green-950">{farm.name}</h3>
                      {farm.isSample && (
                        <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                          SAMPLE DATA
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-green-800/80">
                      <span>{farm.location}</span>
                      {farm.ownerOrManager && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{farm.ownerOrManager}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {farmFields.length} field{farmFields.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    {farm.notes && (
                      <p className="mt-1 text-xs text-green-900/70">{farm.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFarmId(farm.id);
                        document.getElementById('field-name')?.focus();
                      }}
                      className="rounded-lg border border-green-300 bg-white px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-green-50 whitespace-nowrap"
                    >
                      + Add Field
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditFarm(farm)}
                      className="inline-flex items-center gap-1 rounded-lg border border-green-200 bg-white px-2.5 py-1.5 text-xs font-medium text-green-900 hover:bg-green-50"
                      aria-label={`Edit ${farm.name}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {confirmDeleteFarmId === farm.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteFarm(farm.id);
                            setConfirmDeleteFarmId(null);
                            showToast(`Deleted farm "${farm.name}" and its fields.`);
                          }}
                          className="rounded bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFarmId(null)}
                          className="rounded border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteFarmId(farm.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                        aria-label={`Delete ${farm.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {/* Fields Table */}
                {farmFields.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-green-800/75">
                    No fields registered under this farm yet. Select this farm in the form above to add one.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-green-100 text-xs font-medium text-green-800/75">
                          <th className="px-5 py-2.5">Field Name</th>
                          <th className="px-3 py-2.5">Crop</th>
                          <th className="px-3 py-2.5">Planting Date</th>
                          <th className="px-3 py-2.5 text-right">Area (ha)</th>
                          <th className="px-3 py-2.5">Soil &amp; Irrigation</th>
                          <th className="px-3 py-2.5 text-right">Zones</th>
                          <th className="px-5 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-green-50">
                        {farmFields.map((field) => {
                          const zoneCount = state.zones.filter(
                            (z) => z.fieldId === field.id
                          ).length;
                          return (
                            <tr key={field.id} className="hover:bg-green-50/30">
                              <td className="px-5 py-3 font-semibold text-green-950 whitespace-nowrap">
                                {field.name}
                                {field.isSample && (
                                  <span className="ml-2 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                    SAMPLE
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-green-900">{field.cropType}</td>
                              <td className="px-3 py-3 font-mono text-xs tabular-nums text-green-900">
                                {field.plantingDate}
                              </td>
                              <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-green-950">
                                {field.areaHectares} ha
                              </td>
                              <td className="px-3 py-3 text-xs text-green-900/80">
                                {field.soilType} · {field.irrigationMethod}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-green-900">
                                {zoneCount}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onOpenFieldInSection(field.id, 'mapping')}
                                    className="inline-flex items-center gap-1 rounded border border-green-200 bg-green-50 px-2 py-1 text-xs font-medium text-green-900 hover:bg-green-100 whitespace-nowrap"
                                  >
                                    <MapPin className="h-3 w-3" />
                                    Map
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenFieldInSection(field.id, 'zones')}
                                    className="inline-flex items-center gap-1 rounded border border-green-200 bg-white px-2 py-1 text-xs font-medium text-green-900 hover:bg-green-50 whitespace-nowrap"
                                  >
                                    <Layers className="h-3 w-3" />
                                    Zones
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditField(field)}
                                    className="rounded border border-green-200 bg-white px-2 py-1 text-xs font-medium text-green-900 hover:bg-green-50"
                                  >
                                    Edit
                                  </button>
                                  {confirmDeleteFieldId === field.id ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onDeleteField(field.id);
                                          setConfirmDeleteFieldId(null);
                                          showToast(`Deleted field "${field.name}".`);
                                        }}
                                        className="rounded bg-red-700 px-2 py-1 text-xs font-semibold text-white"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteFieldId(null)}
                                        className="rounded border border-gray-300 bg-white px-2 py-1 text-xs"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteFieldId(field.id)}
                                      className="rounded border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
