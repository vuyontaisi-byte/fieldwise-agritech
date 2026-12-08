import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, Layers, Plus, Trash2 } from 'lucide-react';
import { FieldwiseState, ManagementZone, ZoneName } from '../types/fieldwise';
import {
  ZONE_COLORS,
  ZONE_NAMES,
  calculateZonePercentage,
  generateZoneStripPolygons,
  getAllocatedZoneArea,
} from '../utils/calculations';

interface ManagementZonesViewProps {
  state: FieldwiseState;
  initialFieldId?: string;
  onSaveZonesForField: (fieldId: string, zones: ManagementZone[]) => void;
}

export const ManagementZonesView: React.FC<ManagementZonesViewProps> = ({
  state,
  initialFieldId,
  onSaveZonesForField,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(
    initialFieldId || state.fields[0]?.id || ''
  );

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

  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zoneName, setZoneName] = useState<ZoneName>('Zone A');
  const [zoneArea, setZoneArea] = useState<string>('2');
  const [zoneDesc, setZoneDesc] = useState<string>('');
  const [zoneColor, setZoneColor] = useState<string>(ZONE_COLORS['Zone A']);
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const allocatedHa = useMemo(() => getAllocatedZoneArea(fieldZones), [fieldZones]);
  const remainingHa = activeField
    ? Number((activeField.areaHectares - allocatedHa).toFixed(2))
    : 0;

  const availableZoneNames = useMemo(() => {
    const used = new Set(fieldZones.map((z) => z.name));
    return ZONE_NAMES.filter((zn) => !used.has(zn));
  }, [fieldZones]);

  const startEditZone = (zone: ManagementZone) => {
    setEditingZoneId(zone.id);
    setZoneName(zone.name);
    setZoneArea(String(zone.areaHectares));
    setZoneDesc(zone.description);
    setZoneColor(zone.color);
    setFormError('');
  };

  const resetForm = () => {
    setEditingZoneId(null);
    const nextAvail = availableZoneNames[0] ?? 'Zone A';
    setZoneName(nextAvail);
    setZoneColor(ZONE_COLORS[nextAvail]);
    setZoneArea(
      remainingHa > 0 ? String(remainingHa) : activeField ? String(Number((activeField.areaHectares / 5).toFixed(2))) : '2'
    );
    setZoneDesc('');
    setFormError('');
  };

  const syncPolygonsAndSave = (nextZones: ManagementZone[]) => {
    if (!activeField) return;
    const sorted = [...nextZones].sort((a, b) => a.name.localeCompare(b.name));
    if (activeField.boundary && activeField.boundary.length >= 3) {
      const stripMap = generateZoneStripPolygons(
        activeField.boundary,
        sorted.map((z) => ({ name: z.name, areaHectares: z.areaHectares }))
      );
      onSaveZonesForField(
        activeField.id,
        sorted.map((z) => ({
          ...z,
          polygon: z.polygon && z.polygon.length >= 3 ? z.polygon : stripMap[z.name] || [],
        }))
      );
    } else {
      onSaveZonesForField(activeField.id, sorted);
    }
  };

  const handleZoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeField) return;

    const parsedArea = parseFloat(zoneArea);
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setFormError('Zone area must be greater than 0 hectares.');
      return;
    }
    if (!zoneDesc.trim()) {
      setFormError('Please enter a short zone description (e.g., Healthy crop growth).');
      return;
    }

    if (editingZoneId) {
      const updated = fieldZones.map((z) =>
        z.id === editingZoneId
          ? {
              ...z,
              areaHectares: Number(parsedArea.toFixed(2)),
              description: zoneDesc.trim(),
              color: zoneColor,
              isSample: false,
            }
          : z
      );
      syncPolygonsAndSave(updated);
      showToast(`Updated ${zoneName}.`);
      resetForm();
      return;
    }

    if (fieldZones.length >= 5) {
      setFormError('A field can have at most 5 management zones (Zone A to Zone E).');
      return;
    }

    if (fieldZones.some((z) => z.name === zoneName)) {
      setFormError(`${zoneName} already exists in ${activeField.name}.`);
      return;
    }

    const newZone: ManagementZone = {
      id: `zone_${activeField.id}_${zoneName.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}`,
      fieldId: activeField.id,
      name: zoneName,
      color: zoneColor,
      areaHectares: Number(parsedArea.toFixed(2)),
      description: zoneDesc.trim(),
      polygon: [],
      isSample: false,
    };

    syncPolygonsAndSave([...fieldZones, newZone]);
    showToast(`Added ${zoneName} to ${activeField.name}.`);
    resetForm();
  };

  const handleDeleteZone = (zoneId: string) => {
    if (!activeField) return;
    if (fieldZones.length <= 3) {
      setFormError('Fields should maintain between 3 and 5 management zones. Edit an existing zone instead of deleting below 3.');
      return;
    }
    const remaining = fieldZones.filter((z) => z.id !== zoneId);
    syncPolygonsAndSave(remaining);
    showToast('Removed management zone.');
  };

  const handleQuickInitializeZones = (count: number) => {
    if (!activeField) return;
    const perZone = Number((activeField.areaHectares / count).toFixed(2));
    const names = ZONE_NAMES.slice(0, count);
    const created: ManagementZone[] = names.map((name, idx) => ({
      id: `zone_${activeField.id}_${name.replace(/\s+/g, '_').toLowerCase()}`,
      fieldId: activeField.id,
      name,
      color: ZONE_COLORS[name],
      areaHectares:
        idx === names.length - 1
          ? Number((activeField.areaHectares - perZone * (count - 1)).toFixed(2))
          : perZone,
      description: `${name} management zone`,
      polygon: [],
      isSample: false,
    }));
    syncPolygonsAndSave(created);
    showToast(`Created ${count} equal management zones for ${activeField.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Subdivision · Zone A to Zone E
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Management Zones
          </h1>
        </div>

        {state.fields.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="zone-field-select" className="text-xs font-semibold text-green-900">
              Active Field:
            </label>
            <select
              id="zone-field-select"
              value={activeField?.id ?? ''}
              onChange={(e) => {
                setSelectedFieldId(e.target.value);
                setEditingZoneId(null);
                setFormError('');
              }}
              className="rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-medium text-green-950 focus:border-green-700 focus:outline-none"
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
          <Layers className="mx-auto h-8 w-8 text-green-700/60" />
          <p className="mt-2 text-sm font-medium text-green-950">No fields available</p>
          <p className="mt-1 text-xs text-green-800/75">
            Register a farm and field in Farm Management first.
          </p>
        </div>
      ) : (
        <>
          {/* Proportional Field Coverage Bar */}
          <div className="rounded-xl border border-green-200/80 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-green-950">
                  {activeField.name} Allocation Overview
                </h2>
                <p className="text-xs text-green-800/75">
                  Total Field Area: <span className="font-mono font-semibold">{activeField.areaHectares} ha</span> ·
                  Allocated across {fieldZones.length} zones: <span className="font-mono font-semibold">{allocatedHa} ha</span> ·
                  Unallocated: <span className={`font-mono font-semibold ${remainingHa < 0 ? 'text-red-700' : 'text-green-900'}`}>{remainingHa} ha</span>
                </p>
              </div>
              {fieldZones.length === 0 && (
                <div className="flex items-center gap-2">
                  {[3, 4, 5].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleQuickInitializeZones(cnt)}
                      className="rounded-lg border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-green-100"
                    >
                      Quick Split ({cnt} Zones)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {remainingHa < 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                Warning: Allocated zone areas ({allocatedHa} ha) exceed the field&apos;s total area ({activeField.areaHectares} ha). Adjust zone sizes below so they sum to {activeField.areaHectares} ha.
              </div>
            )}

            {fieldZones.length > 0 && (
              <div className="flex h-7 w-full overflow-hidden rounded-lg border border-green-200 bg-green-50">
                {fieldZones.map((zone) => {
                  const pct =
                    activeField.areaHectares > 0
                      ? Math.max(4, (zone.areaHectares / Math.max(activeField.areaHectares, allocatedHa)) * 100)
                      : 20;
                  return (
                    <div
                      key={zone.id}
                      style={{ width: `${pct}%`, backgroundColor: zone.color }}
                      title={`${zone.name}: ${zone.areaHectares} ha`}
                      className="flex items-center justify-center px-1 text-[11px] font-semibold text-white truncate border-r border-white/30 last:border-r-0"
                    >
                      {zone.name}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Add / Edit Zone Form */}
            <form
              onSubmit={handleZoneSubmit}
              className="lg:col-span-4 rounded-xl border border-green-200/80 bg-white p-5 space-y-4 h-fit"
            >
              <div className="flex items-center justify-between border-b border-green-100 pb-3">
                <h2 className="text-base font-semibold text-green-950">
                  {editingZoneId ? `Edit ${zoneName}` : 'Add Management Zone'}
                </h2>
                {editingZoneId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-medium text-green-800 hover:underline"
                  >
                    Cancel
                  </button>
                )}
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="zone-name" className="block text-xs font-semibold text-green-900">
                  Zone Name (Zone A – Zone E)
                </label>
                {editingZoneId ? (
                  <input
                    id="zone-name"
                    type="text"
                    readOnly
                    value={zoneName}
                    className="mt-1 w-full rounded-lg border border-green-200 bg-green-50/50 px-3 py-2 text-sm font-semibold text-green-950"
                  />
                ) : (
                  <select
                    id="zone-name"
                    value={availableZoneNames.includes(zoneName) ? zoneName : availableZoneNames[0] ?? 'Zone A'}
                    onChange={(e) => {
                      const chosen = e.target.value as ZoneName;
                      setZoneName(chosen);
                      setZoneColor(ZONE_COLORS[chosen]);
                    }}
                    disabled={availableZoneNames.length === 0}
                    className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
                  >
                    {availableZoneNames.length === 0 ? (
                      <option value="Zone E">All 5 zones (A–E) assigned</option>
                    ) : (
                      availableZoneNames.map((zn) => (
                        <option key={zn} value={zn}>
                          {zn}
                        </option>
                      ))
                    )}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="zone-area" className="block text-xs font-semibold text-green-900">
                    Zone Area (ha) *
                  </label>
                  <input
                    id="zone-area"
                    type="number"
                    step="0.01"
                    min="0.1"
                    value={zoneArea}
                    onChange={(e) => setZoneArea(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 font-mono text-sm tabular-nums text-green-950 focus:border-green-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="zone-color" className="block text-xs font-semibold text-green-900">
                    Map Colour
                  </label>
                  <input
                    id="zone-color"
                    type="color"
                    value={zoneColor}
                    onChange={(e) => setZoneColor(e.target.value)}
                    className="mt-1 h-[38px] w-full cursor-pointer rounded-lg border border-green-200 bg-white p-1"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="zone-desc" className="block text-xs font-semibold text-green-900">
                  Condition / Description *
                </label>
                <input
                  id="zone-desc"
                  type="text"
                  value={zoneDesc}
                  onChange={(e) => setZoneDesc(e.target.value)}
                  placeholder="e.g., Healthy crop growth or Possible low soil moisture"
                  className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!editingZoneId && availableZoneNames.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {editingZoneId ? 'Save Zone Changes' : 'Add Zone'}
              </button>
            </form>

            {/* Zone Table */}
            <div className="lg:col-span-8 rounded-xl border border-green-200/80 bg-white overflow-hidden">
              <div className="border-b border-green-100 px-5 py-4">
                <h2 className="text-base font-semibold text-green-950">
                  Configured Zones ({fieldZones.length} of 3–5 recommended)
                </h2>
              </div>

              {fieldZones.length === 0 ? (
                <div className="p-8 text-center text-sm text-green-800/75">
                  No management zones created for {activeField.name} yet. Use Quick Split above or add Zone A–E manually.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-green-100 text-xs font-medium text-green-800/75">
                        <th className="px-5 py-3">Zone</th>
                        <th className="px-3 py-3">Description</th>
                        <th className="px-3 py-3 text-right">Area (ha)</th>
                        <th className="px-3 py-3 text-right">% of Field</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-green-50">
                      {fieldZones.map((zone) => {
                        const pct = calculateZonePercentage(
                          zone.name,
                          zone.areaHectares,
                          activeField.areaHectares
                        );
                        return (
                          <tr key={zone.id} className="hover:bg-green-50/40">
                            <td className="px-5 py-3 font-semibold text-green-950 whitespace-nowrap">
                              <span
                                className="mr-2.5 inline-block h-3.5 w-3.5 rounded-sm align-middle"
                                style={{ backgroundColor: zone.color }}
                              />
                              {zone.name}
                              {zone.isSample && (
                                <span className="ml-2 rounded border border-amber-300 bg-amber-100 px-1 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                  SAMPLE
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-green-900/85">{zone.description}</td>
                            <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-green-950">
                              {zone.areaHectares} ha
                            </td>
                            <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-green-900">
                              {pct.valid ? pct.resultText : '—'}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditZone(zone)}
                                  className="inline-flex items-center gap-1 rounded border border-green-200 bg-white px-2.5 py-1 text-xs font-medium text-green-900 hover:bg-green-50"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteZone(zone.id)}
                                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Delete
                                </button>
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
          </div>
        </>
      )}
    </div>
  );
};
