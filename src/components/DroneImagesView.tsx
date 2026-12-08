import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Edit3,
  Info,
  Trash2,
  Upload,
} from 'lucide-react';
import { DroneImage, FieldwiseState } from '../types/fieldwise';

interface DroneImagesViewProps {
  state: FieldwiseState;
  onAddDroneImage: (img: Omit<DroneImage, 'id' | 'createdAt'>) => void;
  onUpdateDroneImage: (img: DroneImage) => void;
  onDeleteDroneImage: (imgId: string) => void;
}

/**
 * Downscales and compresses uploaded aerial photos in-browser so they fit
 * reliably in localStorage while preserving crisp preview clarity.
 */
function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 1100;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const DroneImagesView: React.FC<DroneImagesViewProps> = ({
  state,
  onAddDroneImage,
  onUpdateDroneImage,
  onDeleteDroneImage,
}) => {
  const [selectedFarmId, setSelectedFarmId] = useState<string>(state.farms[0]?.id ?? '');
  const [selectedFieldId, setSelectedFieldId] = useState<string>(state.fields[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [captureDate, setCaptureDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [manualObservation, setManualObservation] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // Editing observation inline
  const [editingImgId, setEditingImgId] = useState<string | null>(null);
  const [editObsText, setEditObsText] = useState('');

  // Side-by-side comparison mode
  const [compareMode, setCompareMode] = useState(false);
  const [leftCompareId, setLeftCompareId] = useState<string>(state.droneImages[0]?.id ?? '');
  const [rightCompareId, setRightCompareId] = useState<string>(
    state.droneImages[1]?.id ?? state.droneImages[0]?.id ?? ''
  );

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  const farmFields = useMemo(
    () =>
      selectedFarmId
        ? state.fields.filter((f) => f.farmId === selectedFarmId)
        : state.fields,
    [state.fields, selectedFarmId]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowed.includes(file.type.toLowerCase())) {
      setFormError('Please upload a JPG, JPEG, or PNG aerial photograph.');
      return;
    }

    try {
      const dataUrl = await compressImageFile(file);
      setPreviewUrl(dataUrl);
      setFileName(file.name);
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetFarmId = selectedFarmId || state.farms[0]?.id;
    const targetFieldId = selectedFieldId || farmFields[0]?.id || state.fields[0]?.id;

    if (!targetFarmId || !targetFieldId) {
      setFormError('Please register a farm and field before uploading drone images.');
      return;
    }
    if (!previewUrl) {
      setFormError('Please choose a JPG, JPEG, or PNG image file to upload.');
      return;
    }
    if (!captureDate) {
      setFormError('Please select the image capture date.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please enter a brief description of the aerial photograph.');
      return;
    }

    onAddDroneImage({
      farmId: targetFarmId,
      fieldId: targetFieldId,
      title: title.trim() || 'Aerial Survey Image',
      captureDate,
      description: description.trim(),
      manualObservation: manualObservation.trim(),
      imageUrl: previewUrl,
      fileName: fileName || 'drone_upload.jpg',
    });

    setTitle('');
    setDescription('');
    setManualObservation('');
    setPreviewUrl('');
    setFileName('');
    setFormError('');
    showToast('Saved aerial photograph and manual observations.');
  };

  const leftCompareImg = state.droneImages.find((i) => i.id === leftCompareId) ?? state.droneImages[0];
  const rightCompareImg =
    state.droneImages.find((i) => i.id === rightCompareId) ??
    state.droneImages[1] ??
    state.droneImages[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            Aerial Survey Library · Manual Visual Inspection
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Drone &amp; Aerial Images
          </h1>
        </div>

        {state.droneImages.length >= 2 && (
          <button
            type="button"
            onClick={() => setCompareMode((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              compareMode
                ? 'bg-green-900 text-white'
                : 'border border-green-300 bg-white text-green-950 hover:bg-green-50'
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" />
            {compareMode ? 'Exit Date Comparison' : 'Compare Dates Side-by-Side'}
          </button>
        )}
      </div>

      {/* Explicit Manual Interpretation Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50/70 px-4 py-3 text-xs text-green-950">
        <Info className="mt-0.5 h-4 w-4 text-green-800 shrink-0" />
        <p>
          <strong>Manual Interpretation Scope:</strong> Upload JPG, JPEG, or PNG aerial photographs to associate them with fields, inspect crop variation visually across dates, and log manual field observations. FIELDWISE does not automatically analyse drone images or diagnose crop diseases.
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

      {/* Side-by-Side Date Comparison Panel */}
      {compareMode && state.droneImages.length >= 2 && (
        <div className="rounded-xl border border-green-300 bg-white p-5 space-y-4">
          <div className="border-b border-green-100 pb-3">
            <h2 className="text-base font-semibold text-green-950">
              Multi-Date Visual Comparison
            </h2>
            <p className="text-xs text-green-800/75">
              Select two survey dates to inspect canopy changes, moisture patches, or emergence gaps side by side.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[
              {
                label: 'Earlier / Baseline Image',
                selectedId: leftCompareImg?.id ?? '',
                onChange: setLeftCompareId,
                img: leftCompareImg,
              },
              {
                label: 'Later / Follow-up Image',
                selectedId: rightCompareImg?.id ?? '',
                onChange: setRightCompareId,
                img: rightCompareImg,
              },
            ].map((slot) => (
              <div key={slot.label} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-green-900">
                    {slot.label}
                  </label>
                  <select
                    value={slot.selectedId}
                    onChange={(e) => slot.onChange(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs font-medium text-green-950"
                  >
                    {state.droneImages.map((img) => (
                      <option key={img.id} value={img.id}>
                        {img.captureDate} — {img.title}
                      </option>
                    ))}
                  </select>
                </div>

                {slot.img && (
                  <div className="rounded-lg border border-green-200 overflow-hidden bg-green-50/30">
                    <img
                      src={slot.img.imageUrl}
                      alt={slot.img.title}
                      referrerPolicy="no-referrer"
                      className="h-60 w-full object-cover"
                    />
                    <div className="p-3 space-y-1 text-xs">
                      <div className="flex items-center justify-between font-semibold text-green-950">
                        <span>{slot.img.title}</span>
                        <span className="font-mono tabular-nums text-green-800">
                          {slot.img.captureDate}
                        </span>
                      </div>
                      <p className="text-green-900/80">{slot.img.description}</p>
                      {slot.img.manualObservation && (
                        <p className="pt-1 text-green-950">
                          <strong>Observation:</strong> {slot.img.manualObservation}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Upload Form */}
        <form
          onSubmit={handleUploadSubmit}
          className="xl:col-span-5 rounded-xl border border-green-200/80 bg-white p-5 space-y-4 h-fit"
        >
          <h2 className="border-b border-green-100 pb-3 text-base font-semibold text-green-950">
            Upload Aerial Photograph
          </h2>

          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="img-farm" className="block text-xs font-semibold text-green-900">
                Farm *
              </label>
              <select
                id="img-farm"
                value={selectedFarmId || state.farms[0]?.id || ''}
                onChange={(e) => {
                  setSelectedFarmId(e.target.value);
                  const firstField = state.fields.find((f) => f.farmId === e.target.value);
                  if (firstField) setSelectedFieldId(firstField.id);
                }}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs text-green-950"
              >
                {state.farms.map((fm) => (
                  <option key={fm.id} value={fm.id}>
                    {fm.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="img-field" className="block text-xs font-semibold text-green-900">
                Field *
              </label>
              <select
                id="img-field"
                value={selectedFieldId || farmFields[0]?.id || ''}
                onChange={(e) => setSelectedFieldId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-xs text-green-950"
              >
                {farmFields.map((fl) => (
                  <option key={fl.id} value={fl.id}>
                    {fl.name} ({fl.cropType})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="drone-file-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-green-300 bg-green-50/40 p-5 text-center hover:bg-green-50 transition-colors"
            >
              <Upload className="h-6 w-6 text-green-800" />
              <span className="mt-2 text-xs font-semibold text-green-950">
                {fileName ? `Selected: ${fileName}` : 'Choose JPG, JPEG, or PNG Drone Photo'}
              </span>
              <span className="mt-0.5 text-[11px] text-green-800/70">
                Previewed locally and saved in browser storage
              </span>
              <input
                id="drone-file-input"
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {previewUrl && (
            <div className="overflow-hidden rounded-lg border border-green-200">
              <img
                src={previewUrl}
                alt="Drone upload preview"
                className="h-44 w-full object-cover"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="img-title" className="block text-xs font-semibold text-green-900">
                Image Title
              </label>
              <input
                id="img-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Mid-Season Flight"
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
              />
            </div>

            <div>
              <label htmlFor="img-date" className="block text-xs font-semibold text-green-900">
                Capture Date *
              </label>
              <input
                id="img-date"
                type="date"
                value={captureDate}
                onChange={(e) => setCaptureDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
              />
            </div>
          </div>

          <div>
            <label htmlFor="img-desc" className="block text-xs font-semibold text-green-900">
              Description *
            </label>
            <input
              id="img-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Altitude, flight coverage, weather conditions..."
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
            />
          </div>

          <div>
            <label htmlFor="img-obs" className="block text-xs font-semibold text-green-900">
              Manual Visual Observation
            </label>
            <textarea
              id="img-obs"
              rows={2}
              value={manualObservation}
              onChange={(e) => setManualObservation(e.target.value)}
              placeholder="Record visible canopy variation, bare patches, or waterlogging..."
              className="mt-1 w-full rounded-lg border border-green-200 px-3 py-2 text-xs text-green-950"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800"
          >
            <Camera className="h-4 w-4" />
            Save Aerial Image
          </button>
        </form>

        {/* Gallery */}
        <div className="xl:col-span-7 space-y-4">
          <h2 className="text-base font-semibold text-green-950">
            Uploaded Aerial Photographs ({state.droneImages.length})
          </h2>

          {state.droneImages.length === 0 ? (
            <div className="rounded-xl border border-green-200 bg-white p-8 text-center text-sm text-green-800/75">
              No drone images uploaded yet. Upload a JPG or PNG aerial photograph on the left.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {state.droneImages.map((img) => {
                const farm = state.farms.find((fm) => fm.id === img.farmId);
                const field = state.fields.find((fl) => fl.id === img.fieldId);

                return (
                  <article
                    key={img.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-green-200/80 bg-white"
                  >
                    <div className="relative h-48 bg-green-950/10">
                      <img
                        src={img.imageUrl}
                        alt={img.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-green-950">{img.title}</h3>
                          {img.isSample && (
                            <span className="rounded border border-amber-300 bg-amber-100 px-1 py-0.5 font-mono text-[10px] font-semibold text-amber-900 shrink-0">
                              SAMPLE
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-green-800/80">
                          {farm?.name ?? 'Farm'} · {field?.name ?? 'Field'} ·{' '}
                          <span className="font-mono tabular-nums">{img.captureDate}</span>
                        </p>
                        <p className="text-xs text-green-900/85">{img.description}</p>

                        {editingImgId === img.id ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              rows={2}
                              value={editObsText}
                              onChange={(e) => setEditObsText(e.target.value)}
                              className="w-full rounded border border-green-300 px-2 py-1 text-xs text-green-950"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateDroneImage({
                                    ...img,
                                    manualObservation: editObsText.trim(),
                                    isSample: false,
                                  });
                                  setEditingImgId(null);
                                  showToast('Updated manual observation.');
                                }}
                                className="rounded bg-green-900 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingImgId(null)}
                                className="rounded border border-gray-300 px-2.5 py-1 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-green-100 bg-green-50/50 p-2.5 text-xs text-green-950">
                            <span className="font-semibold">Manual Observation: </span>
                            {img.manualObservation || 'None recorded yet.'}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-green-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingImgId(img.id);
                            setEditObsText(img.manualObservation);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-green-800 hover:text-green-950"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Observation
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDroneImage(img.id);
                            showToast('Deleted drone image.');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
