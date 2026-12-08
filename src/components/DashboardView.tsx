import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Layers,
  MapPin,
  RotateCcw,
  Sprout,
  Trash2,
} from 'lucide-react';
import { FieldwiseState, NavSection } from '../types/fieldwise';
import { ChartCanvas } from './ChartCanvas';
import { calculateZonePercentage } from '../utils/calculations';

interface DashboardViewProps {
  state: FieldwiseState;
  hasSample: boolean;
  onNavigate: (section: NavSection) => void;
  onClearSampleData: () => void;
  onRestoreSampleData: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  hasSample,
  onNavigate,
  onClearSampleData,
  onRestoreSampleData,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(
    state.fields[0]?.id ?? ''
  );
  const [confirmClearSample, setConfirmClearSample] = useState(false);

  const activeField =
    state.fields.find((f) => f.id === selectedFieldId) ?? state.fields[0];

  const totalAreaHa = useMemo(
    () =>
      Number(
        state.fields.reduce((sum, f) => sum + (f.areaHectares || 0), 0).toFixed(2)
      ),
    [state.fields]
  );

  const outstandingRecommendations = useMemo(
    () => state.recommendations.filter((r) => r.status !== 'Resolved'),
    [state.recommendations]
  );

  const activeZones = useMemo(
    () =>
      activeField
        ? state.zones
            .filter((z) => z.fieldId === activeField.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [state.zones, activeField]
  );

  const zoneAreaChartConfig = useMemo(() => {
    return {
      type: 'bar' as const,
      data: {
        labels: activeZones.map((z) => z.name),
        datasets: [
          {
            label: 'Zone Area (ha)',
            data: activeZones.map((z) => z.areaHectares),
            backgroundColor: activeZones.map((z) => z.color),
            borderRadius: 6,
            maxBarThickness: 44,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx: { parsed: { y: number | null } }) => {
                const val = ctx.parsed.y ?? 0;
                const pct =
                  activeField && activeField.areaHectares > 0
                    ? ((val / activeField.areaHectares) * 100).toFixed(1)
                    : '0';
                return `${val} ha (${pct}% of field)`;
              },
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Area (Hectares)' },
            grid: { color: 'rgba(20, 83, 45, 0.08)' },
          },
          x: {
            grid: { display: false },
          },
        },
      },
    };
  }, [activeZones, activeField]);

  const zoneReadingsChartConfig = useMemo(() => {
    const latestReadings = activeZones.map((zone) => {
      const obs = state.observations
        .filter((o) => o.zoneId === zone.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
      return {
        zoneName: zone.name,
        moisture: obs ? obs.soilMoisturePct : 0,
        populationK: obs ? Number((obs.plantPopulationPerHa / 1000).toFixed(1)) : 0,
      };
    });

    return {
      type: 'bar' as const,
      data: {
        labels: latestReadings.map((r) => r.zoneName),
        datasets: [
          {
            label: 'Soil Moisture (%)',
            data: latestReadings.map((r) => r.moisture),
            backgroundColor: '#15803d',
            borderRadius: 5,
            maxBarThickness: 28,
          },
          {
            label: 'Plant Population (×1,000/ha)',
            data: latestReadings.map((r) => r.populationK),
            backgroundColor: '#86efac',
            borderColor: '#166534',
            borderWidth: 1,
            borderRadius: 5,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom' as const,
            labels: { boxWidth: 12, usePointStyle: true },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(20, 83, 45, 0.08)' },
          },
          x: {
            grid: { display: false },
          },
        },
      },
    };
  }, [activeZones, state.observations]);

  const kpis = [
    {
      label: 'Total Farms Registered',
      value: state.farms.length.toString(),
      sub: 'Registered properties',
      icon: Sprout,
      target: 'farms' as NavSection,
    },
    {
      label: 'Total Fields Registered',
      value: state.fields.length.toString(),
      sub: 'Mapped crop parcels',
      icon: MapPin,
      target: 'farms' as NavSection,
    },
    {
      label: 'Area Monitored',
      value: `${totalAreaHa} ha`,
      sub: 'Total agricultural hectares',
      icon: Layers,
      target: 'mapping' as NavSection,
    },
    {
      label: 'Management Zones',
      value: state.zones.length.toString(),
      sub: 'Active crop-zone units',
      icon: Layers,
      target: 'zones' as NavSection,
    },
    {
      label: 'Crop Observations',
      value: state.observations.length.toString(),
      sub: 'Recorded field inspections',
      icon: ClipboardList,
      target: 'observations' as NavSection,
    },
    {
      label: 'Outstanding Recommendations',
      value: outstandingRecommendations.length.toString(),
      sub: 'Pending or investigated',
      icon: AlertTriangle,
      target: 'recommendations' as NavSection,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Overview · Agricultural Land Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Operations Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasSample ? (
            !confirmClearSample ? (
              <button
                type="button"
                onClick={() => setConfirmClearSample(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Sample Data
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                <span className="font-medium text-red-900">Remove all sample records?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearSampleData();
                    setConfirmClearSample(false);
                  }}
                  className="rounded bg-red-700 px-2.5 py-1 font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSample(false)}
                  className="rounded border border-red-200 bg-white px-2.5 py-1 font-medium text-red-800 hover:bg-red-100 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={onRestoreSampleData}
              className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-3.5 py-2 text-xs font-semibold text-green-900 hover:bg-green-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Sample Data
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 transition-colors whitespace-nowrap shrink-0"
          >
            Generate Field Report
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sample data demonstration notice */}
      {hasSample && (
        <div className="flex flex-col gap-2 rounded-xl border border-green-200 bg-green-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-green-950">
            <span className="mr-2 inline-block rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
              SAMPLE DATA
            </span>
            Loaded <strong className="font-semibold">FIELDWISE Demonstration Farm · Field 01 (Maize, 10 ha)</strong> with 5 illustrative management zones (Zones A–E), observations, drone photos, and recommendations.
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="text-xs font-semibold text-green-900 underline underline-offset-4 hover:text-green-700 whitespace-nowrap shrink-0"
          >
            View Zone B (20%) Math Proof
          </button>
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.target)}
              className="group flex flex-col justify-between rounded-xl border border-green-200/80 bg-white p-4 text-left transition-colors hover:border-green-700/40 hover:bg-green-50/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-green-800/80">{kpi.label}</span>
                <Icon className="h-4 w-4 text-green-800/60 group-hover:text-green-800 transition-colors" />
              </div>
              <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-green-950 tabular-nums">
                {kpi.value}
              </div>
              <div className="mt-1 text-xs text-green-800/65">{kpi.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Field Selector + Charts */}
      <div className="rounded-xl border border-green-200/80 bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-green-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-green-950">
              Field &amp; Management Zone Analytics
            </h2>
            <p className="text-xs text-green-800/75">
              Charts update automatically whenever zone areas or crop observations change.
            </p>
          </div>
          {state.fields.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="dash-field-select" className="text-xs font-medium text-green-900 whitespace-nowrap">
                Active Field:
              </label>
              <select
                id="dash-field-select"
                value={activeField?.id ?? ''}
                onChange={(e) => setSelectedFieldId(e.target.value)}
                className="rounded-lg border border-green-200 bg-green-50/40 px-3 py-1.5 text-sm font-medium text-green-950 focus:border-green-700 focus:outline-none"
              >
                {state.fields.map((field) => {
                  const farm = state.farms.find((fm) => fm.id === field.farmId);
                  return (
                    <option key={field.id} value={field.id}>
                      {farm ? `${farm.name} — ` : ''}
                      {field.name} ({field.cropType}, {field.areaHectares} ha)
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        {!activeField ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-green-950">No fields registered yet</p>
            <p className="mt-1 text-xs text-green-800/70">
              Register a farm and field to start mapping management zones and viewing charts.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('farms')}
              className="mt-4 rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
            >
              Register Farm &amp; Field
            </button>
          </div>
        ) : activeZones.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-green-950">
              No management zones defined for {activeField.name}
            </p>
            <p className="mt-1 text-xs text-green-800/70">
              Create between 3 and 5 management zones (Zone A–Zone E) in Field Mapping or Management Zones.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('zones')}
              className="mt-4 rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
            >
              Create Management Zones
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-green-950">
                Zone Area Distribution ({activeField.name} · {activeField.areaHectares} ha)
              </h3>
              <ChartCanvas
                config={zoneAreaChartConfig}
                heightClass="h-64"
                ariaLabel="Bar chart of management zone areas in hectares"
              />
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-green-950">
                Soil Moisture (%) &amp; Plant Population by Zone
              </h3>
              <ChartCanvas
                config={zoneReadingsChartConfig}
                heightClass="h-64"
                ariaLabel="Grouped bar chart comparing soil moisture and plant population across zones"
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom 2-column operational summary: Zones table + Outstanding recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Zone Snapshot Table */}
        <div className="rounded-xl border border-green-200/80 bg-white p-5">
          <div className="flex items-center justify-between border-b border-green-100 pb-3">
            <h2 className="text-base font-semibold text-green-950">
              Zone Breakdown {activeField ? `— ${activeField.name}` : ''}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('zones')}
              className="text-xs font-semibold text-green-800 hover:text-green-950 whitespace-nowrap"
            >
              Manage Zones
            </button>
          </div>

          {activeZones.length === 0 ? (
            <p className="py-6 text-sm text-green-800/70">No zone records available.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-green-100 text-xs font-medium text-green-800/75">
                    <th className="py-2 pr-3">Zone</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3 text-right">Area</th>
                    <th className="py-2 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-green-50">
                  {activeZones.map((zone) => {
                    const calc = calculateZonePercentage(
                      zone.name,
                      zone.areaHectares,
                      activeField?.areaHectares ?? 0
                    );
                    return (
                      <tr key={zone.id} className="hover:bg-green-50/40">
                        <td className="py-2.5 pr-3 font-medium text-green-950 whitespace-nowrap">
                          <span
                            className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                            style={{ backgroundColor: zone.color }}
                          />
                          {zone.name}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-green-900/80">
                          {zone.description}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-green-950">
                          {zone.areaHectares} ha
                        </td>
                        <td className="py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-green-900">
                          {calc.valid ? calc.resultText : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Outstanding Recommendations Snapshot */}
        <div className="rounded-xl border border-green-200/80 bg-white p-5">
          <div className="flex items-center justify-between border-b border-green-100 pb-3">
            <h2 className="text-base font-semibold text-green-950">
              Priority Recommendations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="text-xs font-semibold text-green-800 hover:text-green-950 whitespace-nowrap"
            >
              View All ({state.recommendations.length})
            </button>
          </div>

          {outstandingRecommendations.length === 0 ? (
            <div className="flex items-center gap-3 py-8 text-sm text-green-900/80">
              <CheckCircle2 className="h-5 w-5 text-green-700 shrink-0" />
              <span>All management recommendations are currently resolved.</span>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-green-100">
              {outstandingRecommendations.slice(0, 5).map((rec) => (
                <li key={rec.id} className="py-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-green-950">
                      {rec.zoneName} · {rec.priority} Priority
                    </span>
                    <span
                      className={`font-medium ${
                        rec.status === 'Pending' ? 'text-amber-800' : 'text-sky-800'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-green-900/80">{rec.suggestedAction}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
