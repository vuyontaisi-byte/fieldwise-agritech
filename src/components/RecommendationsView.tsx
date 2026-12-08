import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  FieldwiseState,
  Recommendation,
  RecommendationPriority,
  RecommendationStatus,
} from '../types/fieldwise';

interface RecommendationsViewProps {
  state: FieldwiseState;
  onUpdateRecommendation: (rec: Recommendation) => void;
  onAddRecommendation: (rec: Omit<Recommendation, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteRecommendation: (recId: string) => void;
  onReevaluateRules: (fieldId: string) => void;
}

const PRIORITIES: RecommendationPriority[] = ['High', 'Medium', 'Low'];
const STATUSES: RecommendationStatus[] = ['Pending', 'Investigated', 'Resolved'];

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  state,
  onUpdateRecommendation,
  onAddRecommendation,
  onDeleteRecommendation,
  onReevaluateRules,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(state.fields[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState<'all' | RecommendationStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | RecommendationPriority>('all');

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

  // Manual recommendation form state
  const [manualZoneId, setManualZoneId] = useState<string>(fieldZones[0]?.id ?? '');
  const [manualReason, setManualReason] = useState('');
  const [manualAction, setManualAction] = useState('');
  const [manualPriority, setManualPriority] = useState<RecommendationPriority>('Medium');
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const visibleRecs = useMemo(() => {
    if (!activeField) return [];
    const priorityRank: Record<RecommendationPriority, number> = {
      High: 0,
      Medium: 1,
      Low: 2,
    };
    return state.recommendations
      .filter((r) => r.fieldId === activeField.id)
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .filter((r) => (priorityFilter === 'all' ? true : r.priority === priorityFilter))
      .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  }, [state.recommendations, activeField, statusFilter, priorityFilter]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeField) return;
    const targetZone =
      fieldZones.find((z) => z.id === manualZoneId) ?? fieldZones[0];
    if (!targetZone) {
      setFormError('Create management zones for this field first.');
      return;
    }
    if (!manualReason.trim() || !manualAction.trim()) {
      setFormError('Enter both a reason and a suggested management action.');
      return;
    }

    onAddRecommendation({
      fieldId: activeField.id,
      zoneId: targetZone.id,
      zoneName: targetZone.name,
      reason: manualReason.trim(),
      suggestedAction: manualAction.trim(),
      priority: manualPriority,
      status: 'Pending',
      source: 'Manual',
    });

    setManualReason('');
    setManualAction('');
    setFormError('');
    showToast(`Added custom recommendation for ${targetZone.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Rule-Based Advisory · Action Tracking
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Management Recommendations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.fields.length > 0 && (
            <select
              aria-label="Select field for recommendations"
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

          {activeField && (
            <button
              type="button"
              onClick={() => {
                onReevaluateRules(activeField.id);
                showToast(`Re-evaluated rule-based recommendations for ${activeField.name}.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-green-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-800 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Run Rule Engine
            </button>
          )}
        </div>
      </div>

      {/* Explicit Advisory Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50/70 px-4 py-3 text-xs text-green-950">
        <Info className="mt-0.5 h-4 w-4 text-green-800 shrink-0" />
        <p>
          <strong>Decision-Support Scope:</strong> Recommendations are generated automatically using simple agronomic thresholds (low soil moisture, weak crop growth, low plant population, or visible pest symptoms). FIELDWISE does not diagnose diseases or prescribe agrochemicals; consult a qualified agricultural extension officer for specialist interventions.
        </p>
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
        <div className="rounded-xl border border-green-200 bg-white p-8 text-center text-sm text-green-800/80">
          Register a field and record crop observations to generate recommendations.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Recommendations List */}
          <div className="xl:col-span-8 space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200/80 bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-green-900">Status:</span>
                {(['all', ...STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      statusFilter === st
                        ? 'bg-green-900 text-white'
                        : 'bg-green-50 text-green-900 hover:bg-green-100'
                    }`}
                  >
                    {st === 'all' ? 'All' : st}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-green-900">Priority:</span>
                {(['all', ...PRIORITIES] as const).map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => setPriorityFilter(pr)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      priorityFilter === pr
                        ? 'bg-green-900 text-white'
                        : 'bg-green-50 text-green-900 hover:bg-green-100'
                    }`}
                  >
                    {pr === 'all' ? 'All' : pr}
                  </button>
                ))}
              </div>
            </div>

            {visibleRecs.length === 0 ? (
              <div className="rounded-xl border border-green-200 bg-white p-8 text-center text-sm text-green-800/75">
                No recommendations match the current filter.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleRecs.map((rec) => {
                  const zone = fieldZones.find((z) => z.id === rec.zoneId);
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-green-200/80 bg-white p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="h-3 w-3 rounded-sm"
                            style={{ backgroundColor: zone?.color ?? '#15803d' }}
                          />
                          <h3 className="text-sm font-bold text-green-950">{rec.zoneName}</h3>
                          <span className="text-xs text-green-800/70">·</span>
                          <span className="text-xs text-green-900/80">{rec.source}</span>
                          {rec.isSample && (
                            <span className="rounded border border-amber-300 bg-amber-100 px-1 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                              SAMPLE
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Priority for ${rec.zoneName}`}
                            value={rec.priority}
                            onChange={(e) =>
                              onUpdateRecommendation({
                                ...rec,
                                priority: e.target.value as RecommendationPriority,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                              rec.priority === 'High'
                                ? 'border-red-300 bg-red-50 text-red-900'
                                : rec.priority === 'Medium'
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-green-300 bg-green-50 text-green-900'
                            }`}
                          >
                            {PRIORITIES.map((p) => (
                              <option key={p} value={p}>
                                {p} Priority
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`Status for ${rec.zoneName}`}
                            value={rec.status}
                            onChange={(e) =>
                              onUpdateRecommendation({
                                ...rec,
                                status: e.target.value as RecommendationStatus,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className="rounded-md border border-green-200 bg-white px-2 py-1 text-xs font-semibold text-green-950"
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecommendation(rec.id);
                              showToast('Recommendation removed.');
                            }}
                            aria-label="Delete recommendation"
                            className="rounded border border-red-200 p-1 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs">
                        <p className="text-green-900/85">
                          <span className="font-semibold text-green-950">Reason: </span>
                          {rec.reason}
                        </p>
                        <p className="text-green-950">
                          <span className="font-semibold">Suggested Action: </span>
                          {rec.suggestedAction}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Custom Recommendation */}
          <form
            onSubmit={handleManualSubmit}
            className="xl:col-span-4 rounded-xl border border-green-200/80 bg-white p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-green-100 pb-3">
              <AlertCircle className="h-4 w-4 text-green-800" />
              <h2 className="text-base font-semibold text-green-950">
                Add Custom Recommendation
              </h2>
            </div>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="rec-zone" className="block text-xs font-semibold text-green-900">
                Management Zone
              </label>
              <select
                id="rec-zone"
                value={fieldZones.find((z) => z.id === manualZoneId)?.id ?? fieldZones[0]?.id ?? ''}
                onChange={(e) => setManualZoneId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs text-green-950"
              >
                {fieldZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rec-priority" className="block text-xs font-semibold text-green-900">
                Priority Level
              </label>
              <select
                id="rec-priority"
                value={manualPriority}
                onChange={(e) => setManualPriority(e.target.value as RecommendationPriority)}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs text-green-950"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rec-reason" className="block text-xs font-semibold text-green-900">
                Reason / Field Finding *
              </label>
              <textarea
                id="rec-reason"
                rows={2}
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Describe observed condition..."
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
              />
            </div>

            <div>
              <label htmlFor="rec-action" className="block text-xs font-semibold text-green-900">
                Suggested Action *
              </label>
              <textarea
                id="rec-action"
                rows={3}
                value={manualAction}
                onChange={(e) => setManualAction(e.target.value)}
                placeholder="Recommended follow-up inspection or irrigation check..."
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
              />
            </div>

            <button
              type="submit"
              disabled={fieldZones.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Save Recommendation
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
