import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Camera,
  ClipboardList,
  FileText,
  Layers,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Sprout,
  X,
} from 'lucide-react';
import {
  CropObservation,
  DroneImage,
  Farm,
  Field,
  FieldwiseState,
  ManagementZone,
  NavSection,
  Recommendation,
} from './types/fieldwise';
import {
  hasSampleRecords,
  loadAppState,
  removeSampleRecords,
  saveAppState,
} from './utils/storage';
import { createSampleDataState } from './data/sampleData';
import { evaluateRecommendationsForField } from './utils/recommendationsEngine';
import { FieldwiseLogo } from './components/FieldwiseLogo';
import { DashboardView } from './components/DashboardView';
import { FarmManagementView } from './components/FarmManagementView';
import { FieldMappingView } from './components/FieldMappingView';
import { ManagementZonesView } from './components/ManagementZonesView';
import { CropObservationsView } from './components/CropObservationsView';
import { MathematicalAnalysisView } from './components/MathematicalAnalysisView';
import { DroneImagesView } from './components/DroneImagesView';
import { RecommendationsView } from './components/RecommendationsView';
import { ReportsView } from './components/ReportsView';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'farms', label: 'Farm Management', icon: Sprout },
  { id: 'mapping', label: 'Field Mapping', icon: MapIcon },
  { id: 'zones', label: 'Management Zones', icon: Layers },
  { id: 'observations', label: 'Crop Observations', icon: ClipboardList },
  { id: 'analysis', label: 'Mathematical Analysis', icon: Calculator },
  { id: 'drone', label: 'Drone Images', icon: Camera },
  { id: 'recommendations', label: 'Recommendations', icon: AlertTriangle },
  { id: 'reports', label: 'Reports', icon: FileText },
];

export default function App() {
  const [state, setState] = useState<FieldwiseState>(() => loadAppState());
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [focusedFieldId, setFocusedFieldId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState('');

  useEffect(() => {
    const res = saveAppState(state);
    if (!res.ok && res.error) {
      setStorageWarning(res.error);
    } else {
      setStorageWarning('');
    }
  }, [state]);

  const hasSample = hasSampleRecords(state);

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleOpenFieldInSection = (fieldId: string, section: NavSection) => {
    setFocusedFieldId(fieldId);
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const handleClearSampleData = () => {
    setState((prev) => removeSampleRecords(prev));
  };

  const handleRestoreSampleData = () => {
    const sample = createSampleDataState();
    setState((prev) => ({
      farms: [...sample.farms, ...prev.farms.filter((f) => !f.isSample)],
      fields: [...sample.fields, ...prev.fields.filter((f) => !f.isSample)],
      zones: [...sample.zones, ...prev.zones.filter((z) => !z.isSample)],
      observations: [...sample.observations, ...prev.observations.filter((o) => !o.isSample)],
      droneImages: [...sample.droneImages, ...prev.droneImages.filter((d) => !d.isSample)],
      recommendations: [
        ...sample.recommendations,
        ...prev.recommendations.filter((r) => !r.isSample),
      ],
    }));
  };

  // Farm CRUD
  const handleAddFarm = (farmData: Omit<Farm, 'id' | 'createdAt'>) => {
    const newFarm: Farm = {
      ...farmData,
      id: `farm_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, farms: [...prev.farms, newFarm] }));
  };

  const handleUpdateFarm = (updated: Farm) => {
    setState((prev) => ({
      ...prev,
      farms: prev.farms.map((f) => (f.id === updated.id ? updated : f)),
    }));
  };

  const handleDeleteFarm = (farmId: string) => {
    setState((prev) => {
      const removedFieldIds = new Set(
        prev.fields.filter((fl) => fl.farmId === farmId).map((fl) => fl.id)
      );
      return {
        farms: prev.farms.filter((f) => f.id !== farmId),
        fields: prev.fields.filter((fl) => fl.farmId !== farmId),
        zones: prev.zones.filter((z) => !removedFieldIds.has(z.fieldId)),
        observations: prev.observations.filter((o) => !removedFieldIds.has(o.fieldId)),
        droneImages: prev.droneImages.filter(
          (img) => img.farmId !== farmId && !removedFieldIds.has(img.fieldId)
        ),
        recommendations: prev.recommendations.filter(
          (r) => !removedFieldIds.has(r.fieldId)
        ),
      };
    });
  };

  // Field CRUD
  const handleAddField = (fieldData: Omit<Field, 'id' | 'createdAt'>) => {
    const newField: Field = {
      ...fieldData,
      id: `field_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, fields: [...prev.fields, newField] }));
  };

  const handleUpdateField = (updated: Field) => {
    setState((prev) => ({
      ...prev,
      fields: prev.fields.map((fl) => (fl.id === updated.id ? updated : fl)),
    }));
  };

  const handleDeleteField = (fieldId: string) => {
    setState((prev) => ({
      ...prev,
      fields: prev.fields.filter((fl) => fl.id !== fieldId),
      zones: prev.zones.filter((z) => z.fieldId !== fieldId),
      observations: prev.observations.filter((o) => o.fieldId !== fieldId),
      droneImages: prev.droneImages.filter((img) => img.fieldId !== fieldId),
      recommendations: prev.recommendations.filter((r) => r.fieldId !== fieldId),
    }));
  };

  // Zones Save
  const handleSaveZonesForField = (fieldId: string, newFieldZones: ManagementZone[]) => {
    setState((prev) => {
      const nextZones = [
        ...prev.zones.filter((z) => z.fieldId !== fieldId),
        ...newFieldZones,
      ];
      const nextRecs = evaluateRecommendationsForField(
        fieldId,
        nextZones,
        prev.observations,
        prev.recommendations
      );
      return {
        ...prev,
        zones: nextZones,
        recommendations: nextRecs,
      };
    });
  };

  // Observations CRUD (auto-syncs recommendations)
  const handleAddObservation = (obsData: Omit<CropObservation, 'id' | 'createdAt'>) => {
    const newObs: CropObservation = {
      ...obsData,
      id: `obs_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => {
      const nextObs = [...prev.observations, newObs];
      const nextRecs = evaluateRecommendationsForField(
        newObs.fieldId,
        prev.zones,
        nextObs,
        prev.recommendations
      );
      return {
        ...prev,
        observations: nextObs,
        recommendations: nextRecs,
      };
    });
  };

  const handleUpdateObservation = (updated: CropObservation) => {
    setState((prev) => {
      const nextObs = prev.observations.map((o) => (o.id === updated.id ? updated : o));
      const nextRecs = evaluateRecommendationsForField(
        updated.fieldId,
        prev.zones,
        nextObs,
        prev.recommendations
      );
      return {
        ...prev,
        observations: nextObs,
        recommendations: nextRecs,
      };
    });
  };

  const handleDeleteObservation = (obsId: string) => {
    setState((prev) => {
      const target = prev.observations.find((o) => o.id === obsId);
      const nextObs = prev.observations.filter((o) => o.id !== obsId);
      const nextRecs = target
        ? evaluateRecommendationsForField(
            target.fieldId,
            prev.zones,
            nextObs,
            prev.recommendations
          )
        : prev.recommendations;
      return {
        ...prev,
        observations: nextObs,
        recommendations: nextRecs,
      };
    });
  };

  // Drone Images CRUD
  const handleAddDroneImage = (imgData: Omit<DroneImage, 'id' | 'createdAt'>) => {
    const newImg: DroneImage = {
      ...imgData,
      id: `img_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, droneImages: [newImg, ...prev.droneImages] }));
  };

  const handleUpdateDroneImage = (updated: DroneImage) => {
    setState((prev) => ({
      ...prev,
      droneImages: prev.droneImages.map((img) => (img.id === updated.id ? updated : img)),
    }));
  };

  const handleDeleteDroneImage = (imgId: string) => {
    setState((prev) => ({
      ...prev,
      droneImages: prev.droneImages.filter((img) => img.id !== imgId),
    }));
  };

  // Recommendations CRUD
  const handleUpdateRecommendation = (updated: Recommendation) => {
    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.map((r) => (r.id === updated.id ? updated : r)),
    }));
  };

  const handleAddRecommendation = (
    recData: Omit<Recommendation, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const now = new Date().toISOString();
    const newRec: Recommendation = {
      ...recData,
      id: `rec_manual_${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, recommendations: [newRec, ...prev.recommendations] }));
  };

  const handleDeleteRecommendation = (recId: string) => {
    setState((prev) => ({
      ...prev,
      recommendations: prev.recommendations.filter((r) => r.id !== recId),
    }));
  };

  const handleReevaluateRules = (fieldId: string) => {
    setState((prev) => ({
      ...prev,
      recommendations: evaluateRecommendationsForField(
        fieldId,
        prev.zones,
        prev.observations,
        prev.recommendations
      ),
    }));
  };

  const outstandingCount = state.recommendations.filter(
    (r) => r.status !== 'Resolved'
  ).length;

  return (
    <div className="min-h-screen bg-[#f4f8f5] text-green-950 flex flex-col lg:flex-row">
      {/* Mobile Header (hidden on desktop and print) */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-green-200 bg-white px-4 py-3 lg:hidden">
        <FieldwiseLogo />
        <button
          type="button"
          onClick={() => setMobileMenuOpen((o) => !o)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-green-200 text-green-950 hover:bg-green-50"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-green-950/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-green-200 bg-white flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="hidden lg:flex items-center justify-between border-b border-green-100 px-5 py-4">
            <FieldwiseLogo />
          </div>

          <div className="px-4 pt-4 pb-2 lg:hidden flex items-center justify-between border-b border-green-100">
            <FieldwiseLogo />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-green-900 hover:bg-green-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav aria-label="Main navigation" className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-green-900 text-white'
                      : 'text-green-950/85 hover:bg-green-50 hover:text-green-950'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'recommendations' && outstandingCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isActive ? 'text-green-100' : 'text-amber-800 font-semibold'
                      }`}
                    >
                      {outstandingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-green-100 p-4 text-xs text-green-900/75 space-y-1">
          <div className="font-semibold text-green-950">FIELDWISE Prototype</div>
          <div>Agricultural Land Intelligence &amp; Crop-Zone Management</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
          {storageWarning && (
            <div className="no-print mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              Storage warning: {storageWarning}
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardView
              state={state}
              hasSample={hasSample}
              onNavigate={handleNavigate}
              onClearSampleData={handleClearSampleData}
              onRestoreSampleData={handleRestoreSampleData}
            />
          )}

          {activeSection === 'farms' && (
            <FarmManagementView
              state={state}
              onAddFarm={handleAddFarm}
              onUpdateFarm={handleUpdateFarm}
              onDeleteFarm={handleDeleteFarm}
              onAddField={handleAddField}
              onUpdateField={handleUpdateField}
              onDeleteField={handleDeleteField}
              onOpenFieldInSection={handleOpenFieldInSection}
            />
          )}

          {activeSection === 'mapping' && (
            <FieldMappingView
              state={state}
              initialFieldId={focusedFieldId}
              onUpdateField={handleUpdateField}
              onSaveZonesForField={handleSaveZonesForField}
            />
          )}

          {activeSection === 'zones' && (
            <ManagementZonesView
              state={state}
              initialFieldId={focusedFieldId}
              onSaveZonesForField={handleSaveZonesForField}
            />
          )}

          {activeSection === 'observations' && (
            <CropObservationsView
              state={state}
              onAddObservation={handleAddObservation}
              onUpdateObservation={handleUpdateObservation}
              onDeleteObservation={handleDeleteObservation}
            />
          )}

          {activeSection === 'analysis' && <MathematicalAnalysisView state={state} />}

          {activeSection === 'drone' && (
            <DroneImagesView
              state={state}
              onAddDroneImage={handleAddDroneImage}
              onUpdateDroneImage={handleUpdateDroneImage}
              onDeleteDroneImage={handleDeleteDroneImage}
            />
          )}

          {activeSection === 'recommendations' && (
            <RecommendationsView
              state={state}
              onUpdateRecommendation={handleUpdateRecommendation}
              onAddRecommendation={handleAddRecommendation}
              onDeleteRecommendation={handleDeleteRecommendation}
              onReevaluateRules={handleReevaluateRules}
            />
          )}

          {activeSection === 'reports' && <ReportsView state={state} />}
        </div>
      </main>
    </div>
  );
}
