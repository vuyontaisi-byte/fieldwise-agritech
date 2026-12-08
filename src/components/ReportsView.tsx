import React, { useMemo, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { FieldwiseState } from '../types/fieldwise';
import {
  calculateAverageObservation,
  calculatePercentageDifference,
  calculateZonePercentage,
} from '../utils/calculations';
import { ChartCanvas } from './ChartCanvas';

interface ReportsViewProps {
  state: FieldwiseState;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ state }) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(state.fields[0]?.id ?? '');
  const activeField =
    state.fields.find((f) => f.id === selectedFieldId) ?? state.fields[0];
  const activeFarm = activeField
    ? state.farms.find((fm) => fm.id === activeField.farmId)
    : undefined;

  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const fieldZones = useMemo(
    () =>
      activeField
        ? state.zones
            .filter((z) => z.fieldId === activeField.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [state.zones, activeField]
  );

  const fieldObservations = useMemo(
    () =>
      activeField
        ? state.observations
            .filter((o) => o.fieldId === activeField.id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        : [],
    [state.observations, activeField]
  );

  const fieldRecs = useMemo(
    () => (activeField ? state.recommendations.filter((r) => r.fieldId === activeField.id) : []),
    [state.recommendations, activeField]
  );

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

  const reportChartConfig = useMemo(() => {
    const zoneData = fieldZones.map((zone) => {
      const obs = fieldObservations.find((o) => o.zoneId === zone.id);
      return {
        name: zone.name,
        moisture: obs?.soilMoisturePct ?? 0,
        populationK: obs ? Number((obs.plantPopulationPerHa / 1000).toFixed(1)) : 0,
      };
    });

    return {
      type: 'bar' as const,
      data: {
        labels: zoneData.map((d) => d.name),
        datasets: [
          {
            label: 'Soil Moisture (%)',
            data: zoneData.map((d) => d.moisture),
            backgroundColor: '#15803d',
            borderRadius: 4,
            maxBarThickness: 28,
          },
          {
            label: 'Plant Population (×1,000/ha)',
            data: zoneData.map((d) => d.populationK),
            backgroundColor: '#0284c7',
            borderRadius: 4,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false as const,
        plugins: {
          legend: { position: 'bottom' as const },
        },
        scales: {
          y: { beginAtZero: true },
        },
      },
    };
  }, [fieldZones, fieldObservations]);

  const handleExportCSV = () => {
    if (!activeField) return;
    const rows: string[][] = [
      ['FIELDWISE AGRICULTURAL FIELD REPORT'],
      ['Farm', activeFarm?.name ?? 'N/A', 'Location', activeFarm?.location ?? 'N/A'],
      ['Field', activeField.name, 'Crop', activeField.cropType],
      ['Total Area (ha)', String(activeField.areaHectares), 'Planting Date', activeField.plantingDate],
      ['Soil Type', activeField.soilType, 'Irrigation', activeField.irrigationMethod],
      [],
      ['MANAGEMENT ZONES'],
      ['Zone', 'Description', 'Area (ha)', 'Percentage of Field (%)'],
    ];

    fieldZones.forEach((z) => {
      const pct = calculateZonePercentage(z.name, z.areaHectares, activeField.areaHectares);
      rows.push([
        z.name,
        z.description,
        String(z.areaHectares),
        pct.valid ? String(pct.numericResult) : 'N/A',
      ]);
    });

    rows.push([]);
    rows.push(['CROP OBSERVATIONS']);
    rows.push([
      'Date',
      'Zone',
      'Growth Condition',
      'Soil Moisture (%)',
      'Plant Population (/ha)',
      'Water Stress',
      'Pest Symptoms',
      'Variation',
      'Comments',
    ]);

    fieldObservations.forEach((o) => {
      const zName = fieldZones.find((z) => z.id === o.zoneId)?.name ?? 'Zone';
      rows.push([
        o.date,
        zName,
        o.growthCondition,
        String(o.soilMoisturePct),
        String(o.plantPopulationPerHa),
        o.waterStress,
        o.pestSymptoms,
        o.cropVariation,
        o.comments,
      ]);
    });

    rows.push([]);
    rows.push(['MANAGEMENT RECOMMENDATIONS']);
    rows.push(['Zone', 'Priority', 'Status', 'Reason', 'Suggested Action']);
    fieldRecs.forEach((r) => {
      rows.push([r.zoneName, r.priority, r.status, r.reason, r.suggestedAction]);
    });

    const csvContent = rows
      .map((row) =>
        row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FIELDWISE_${activeField.name.replace(/\s+/g, '_')}_Report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (!activeField) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 42;
    let y = 46;

    const ensureSpace = (needed: number) => {
      if (y + needed > 780) {
        doc.addPage();
        y = 46;
      }
    };

    // Header bar
    doc.setFillColor(20, 83, 45);
    doc.rect(margin, y - 16, pageWidth - margin * 2, 42, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('FIELDWISE — Agricultural Field Report', margin + 14, y + 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Generated ${new Date().toLocaleDateString()}`,
      pageWidth - margin - 110,
      y + 8
    );
    y += 46;

    // Farm & Field Details
    doc.setTextColor(15, 36, 25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('1. Farm & Field Details', margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const details = [
      `Farm: ${activeFarm?.name ?? 'N/A'} (${activeFarm?.location ?? 'N/A'})`,
      `Field: ${activeField.name}   |   Crop: ${activeField.cropType}   |   Total Area: ${activeField.areaHectares} ha`,
      `Planting Date: ${activeField.plantingDate}   |   Soil: ${activeField.soilType}   |   Irrigation: ${activeField.irrigationMethod}`,
    ];
    details.forEach((line) => {
      doc.text(line, margin, y);
      y += 14;
    });
    y += 10;

    // Management Zones
    ensureSpace(100);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('2. Management Zones & Area Percentages', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    fieldZones.forEach((z) => {
      ensureSpace(18);
      const pct = calculateZonePercentage(z.name, z.areaHectares, activeField.areaHectares);
      doc.text(
        `• ${z.name}: ${z.areaHectares} ha (${pct.valid ? pct.resultText : '—'}) — ${z.description}`,
        margin + 6,
        y
      );
      y += 14;
    });
    y += 10;

    // Mathematical Calculations
    ensureSpace(80);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('3. Mathematical Analysis Summary', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`• Average Soil Moisture: ${avgMoisture.resultText} (${avgMoisture.valuesUsed})`, margin + 6, y);
    y += 14;
    doc.text(`• Average Plant Population: ${avgPopulation.resultText}`, margin + 6, y);
    y += 18;

    // Chart snapshot
    if (chartCanvasRef.current) {
      ensureSpace(190);
      const imgData = chartCanvasRef.current.toDataURL('image/png', 1.0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('4. Zone Readings Chart', margin, y);
      y += 10;
      doc.addImage(imgData, 'PNG', margin, y, pageWidth - margin * 2, 165);
      y += 180;
    }

    // Observations
    ensureSpace(70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('5. Crop Observations', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    fieldObservations.forEach((o) => {
      ensureSpace(28);
      const zName = fieldZones.find((z) => z.id === o.zoneId)?.name ?? 'Zone';
      doc.text(
        `${o.date} | ${zName} | Growth: ${o.growthCondition} | Moisture: ${o.soilMoisturePct}% | Pop: ${o.plantPopulationPerHa.toLocaleString()}/ha | Stress: ${o.waterStress}`,
        margin + 6,
        y
      );
      y += 13;
    });
    y += 10;

    // Recommendations
    ensureSpace(70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('6. Management Recommendations', margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    fieldRecs.forEach((r) => {
      ensureSpace(32);
      const lines = doc.splitTextToSize(
        `[${r.priority} / ${r.status}] ${r.zoneName}: ${r.suggestedAction}`,
        pageWidth - margin * 2 - 12
      );
      doc.text(lines, margin + 6, y);
      y += lines.length * 12 + 4;
    });

    doc.save(`FIELDWISE_${activeField.name.replace(/\s+/g, '_')}_Report.pdf`);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar (hidden during print) */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Documentation · Printable &amp; Downloadable Reports
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Field Report Generator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.fields.length > 0 && (
            <select
              aria-label="Select field for report"
              value={activeField?.id ?? ''}
              onChange={(e) => setSelectedFieldId(e.target.value)}
              className="rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-medium text-green-950"
            >
              {state.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.cropType})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={!activeField}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-green-300 bg-white px-3.5 py-2 text-xs font-semibold text-green-950 hover:bg-green-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Report
          </button>

          <button
            type="button"
            disabled={!activeField}
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 rounded-lg bg-green-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </button>

          <button
            type="button"
            disabled={!activeField}
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-green-300 bg-green-50 px-3.5 py-2 text-xs font-semibold text-green-950 hover:bg-green-100 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {!activeField ? (
        <div className="rounded-xl border border-green-200 bg-white p-8 text-center text-sm text-green-800/75">
          <FileText className="mx-auto mb-2 h-8 w-8 text-green-700/60" />
          Register a farm and field first to generate a report.
        </div>
      ) : (
        <div className="print-container rounded-xl border border-green-200 bg-white p-6 sm:p-8 space-y-7">
          {/* Report Banner */}
          <div className="flex flex-col gap-2 border-b-2 border-green-900 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold tracking-wide text-green-800">
                FIELDWISE · AGRICULTURAL LAND INTELLIGENCE REPORT
              </div>
              <h2 className="mt-1 text-2xl font-bold text-green-950">
                {activeFarm?.name ?? 'Farm'} — {activeField.name}
              </h2>
            </div>
            <div className="text-xs text-green-900/80 sm:text-right">
              <div>Report Date: {new Date().toISOString().slice(0, 10)}</div>
              {activeField.isSample && (
                <div className="font-mono font-semibold text-amber-800">
                  INCLUDES SAMPLE DEMONSTRATION DATA
                </div>
              )}
            </div>
          </div>

          {/* 1. Farm & Field Metadata */}
          <section className="print-break-inside-avoid grid grid-cols-2 gap-4 rounded-lg border border-green-100 bg-green-50/40 p-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-green-800/75">Farm Location</span>
              <p className="mt-0.5 font-semibold text-green-950">
                {activeFarm?.location ?? '—'}
              </p>
            </div>
            <div>
              <span className="text-green-800/75">Crop Type</span>
              <p className="mt-0.5 font-semibold text-green-950">{activeField.cropType}</p>
            </div>
            <div>
              <span className="text-green-800/75">Total Field Area</span>
              <p className="mt-0.5 font-mono font-bold tabular-nums text-green-950">
                {activeField.areaHectares} hectares
              </p>
            </div>
            <div>
              <span className="text-green-800/75">Planting Date</span>
              <p className="mt-0.5 font-mono font-semibold tabular-nums text-green-950">
                {activeField.plantingDate}
              </p>
            </div>
            <div>
              <span className="text-green-800/75">Soil Type</span>
              <p className="mt-0.5 font-semibold text-green-950">{activeField.soilType}</p>
            </div>
            <div>
              <span className="text-green-800/75">Irrigation Method</span>
              <p className="mt-0.5 font-semibold text-green-950">
                {activeField.irrigationMethod}
              </p>
            </div>
          </section>

          {/* 2. Management Zones & Area Percentages */}
          <section className="print-break-inside-avoid space-y-3">
            <h3 className="text-base font-bold text-green-950">
              Management Zones &amp; Field Share
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-green-200 text-green-800">
                    <th className="py-2 pr-3">Zone</th>
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 pr-3 text-right">Area (ha)</th>
                    <th className="py-2 pr-3">Formula Calculation</th>
                    <th className="py-2 text-right">% of Field</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-green-100">
                  {fieldZones.map((z) => {
                    const calc = calculateZonePercentage(
                      z.name,
                      z.areaHectares,
                      activeField.areaHectares
                    );
                    return (
                      <tr key={z.id}>
                        <td className="py-2 pr-3 font-semibold text-green-950 whitespace-nowrap">
                          <span
                            className="mr-2 inline-block h-2.5 w-2.5 rounded-sm align-middle"
                            style={{ backgroundColor: z.color }}
                          />
                          {z.name}
                        </td>
                        <td className="py-2 pr-3 text-green-900">{z.description}</td>
                        <td className="py-2 pr-3 text-right font-mono tabular-nums">
                          {z.areaHectares} ha
                        </td>
                        <td className="py-2 pr-3 font-mono text-green-800">
                          {calc.valuesUsed}
                        </td>
                        <td className="py-2 text-right font-mono font-bold tabular-nums text-green-950">
                          {calc.resultText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. Mathematical Calculations & Chart */}
          <section className="print-break-inside-avoid grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-green-950">
                Mathematical Calculations
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-lg border border-green-100 bg-green-50/40 p-3">
                  <div className="font-semibold text-green-950">
                    Average Soil Moisture: <span className="font-mono">{avgMoisture.resultText}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-green-900/80">{avgMoisture.valuesUsed}</div>
                </div>

                <div className="rounded-lg border border-green-100 bg-green-50/40 p-3">
                  <div className="font-semibold text-green-950">
                    Average Plant Population:{' '}
                    <span className="font-mono">{avgPopulation.resultText}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-green-900/80">
                    {avgPopulation.valuesUsed}
                  </div>
                </div>

                {fieldZones.length > 0 && avgMoisture.numericResult !== null && (
                  <div className="rounded-lg border border-green-100 bg-green-50/40 p-3 space-y-1">
                    <div className="font-semibold text-green-950">
                      Zone Soil Moisture % Difference vs Field Average
                    </div>
                    {fieldZones.map((z) => {
                      const obs = fieldObservations.find((o) => o.zoneId === z.id);
                      if (!obs) return null;
                      const diff = calculatePercentageDifference(
                        obs.soilMoisturePct,
                        avgMoisture.numericResult!,
                        'Soil Moisture',
                        '%',
                        z.name,
                        'Field Average'
                      );
                      return (
                        <div key={z.id} className="flex justify-between font-mono">
                          <span>{z.name} ({obs.soilMoisturePct}%):</span>
                          <span className="font-semibold">{diff.resultText}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-base font-bold text-green-950">
                Zone Readings Visualization
              </h3>
              <ChartCanvas
                config={reportChartConfig}
                heightClass="h-56"
                ariaLabel="Report chart of soil moisture and plant population per zone"
                onChartReady={(canvas) => {
                  chartCanvasRef.current = canvas;
                }}
              />
            </div>
          </section>

          {/* 4. Crop Observations */}
          <section className="print-break-inside-avoid space-y-3">
            <h3 className="text-base font-bold text-green-950">
              Crop Observations Log ({fieldObservations.length})
            </h3>
            {fieldObservations.length === 0 ? (
              <p className="text-xs text-green-800/75">No observations recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-green-200 text-green-800">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 pr-3">Zone</th>
                      <th className="py-2 pr-3">Growth</th>
                      <th className="py-2 pr-3 text-right">Moisture</th>
                      <th className="py-2 pr-3 text-right">Population</th>
                      <th className="py-2 pr-3">Water Stress</th>
                      <th className="py-2">Pest / Variation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-green-100">
                    {fieldObservations.map((o) => {
                      const zName = fieldZones.find((z) => z.id === o.zoneId)?.name ?? 'Zone';
                      return (
                        <tr key={o.id}>
                          <td className="py-2 pr-3 font-mono tabular-nums">{o.date}</td>
                          <td className="py-2 pr-3 font-semibold text-green-950">{zName}</td>
                          <td className="py-2 pr-3">{o.growthCondition}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">
                            {o.soilMoisturePct}%
                          </td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">
                            {o.plantPopulationPerHa.toLocaleString()}/ha
                          </td>
                          <td className="py-2 pr-3">{o.waterStress}</td>
                          <td className="py-2">
                            {o.pestSymptoms} · {o.cropVariation}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 5. Recommendations */}
          <section className="print-break-inside-avoid space-y-3">
            <h3 className="text-base font-bold text-green-950">
              Management Recommendations ({fieldRecs.length})
            </h3>
            {fieldRecs.length === 0 ? (
              <p className="text-xs text-green-800/75">No recommendations logged.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-green-200 text-green-800">
                      <th className="py-2 pr-3">Zone</th>
                      <th className="py-2 pr-3">Priority</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Reason</th>
                      <th className="py-2">Suggested Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-green-100">
                    {fieldRecs.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-3 font-semibold text-green-950 whitespace-nowrap">
                          {r.zoneName}
                        </td>
                        <td className="py-2 pr-3 font-medium">{r.priority}</td>
                        <td className="py-2 pr-3 font-medium">{r.status}</td>
                        <td className="py-2 pr-3 text-green-900">{r.reason}</td>
                        <td className="py-2 text-green-950">{r.suggestedAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
