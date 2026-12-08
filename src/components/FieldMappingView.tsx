import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Check,
  CheckCircle2,
  Compass,
  Eraser,
  Layers,
  MapPin,
  PenTool,
  Search,
  Undo2,
} from 'lucide-react';
import {
  Field,
  FieldwiseState,
  LatLngTuple,
  ManagementZone,
  ZoneName,
} from '../types/fieldwise';
import {
  ZONE_COLORS,
  ZONE_NAMES,
  calculatePolygonAreaHectares,
  calculateZonePercentage,
  generateZoneStripPolygons,
  getPolygonCenter,
} from '../utils/calculations';

interface FieldMappingViewProps {
  state: FieldwiseState;
  initialFieldId?: string;
  onUpdateField: (field: Field) => void;
  onSaveZonesForField: (fieldId: string, zones: ManagementZone[]) => void;
}

type DrawMode = 'idle' | 'field_boundary' | 'zone_polygon';

export const FieldMappingView: React.FC<FieldMappingViewProps> = ({
  state,
  initialFieldId,
  onUpdateField,
  onSaveZonesForField,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState<string>(
    initialFieldId || state.fields[0]?.id || ''
  );

  const activeField =
    state.fields.find((f) => f.id === selectedFieldId) ?? state.fields[0];

  const activeZones = useMemo(
    () =>
      activeField
        ? state.zones
            .filter((z) => z.fieldId === activeField.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [state.zones, activeField]
  );

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const drawGroupRef = useRef<L.LayerGroup | null>(null);

  const [baseLayer, setBaseLayer] = useState<'osm' | 'satellite'>('osm');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState('');
  const [manualLat, setManualLat] = useState('-14.986');
  const [manualLng, setManualLng] = useState('28.248');

  const [drawMode, setDrawMode] = useState<DrawMode>('idle');
  const [drawingTargetZone, setDrawingTargetZone] = useState<ZoneName>('Zone A');
  const [draftPoints, setDraftPoints] = useState<LatLngTuple[]>([]);

  // Simplified Zone Generator state (3-5 zones)
  const [zoneCount, setZoneCount] = useState<number>(
    Math.min(5, Math.max(3, activeZones.length || 5))
  );
  const [manualZoneAreas, setManualZoneAreas] = useState<Record<ZoneName, string>>({
    'Zone A': '2',
    'Zone B': '2',
    'Zone C': '2',
    'Zone D': '2',
    'Zone E': '2',
  });
  const [statusMessage, setStatusMessage] = useState('');

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  // Sync manual inputs when switching fields
  useEffect(() => {
    if (!activeField) return;
    setManualLat(String(activeField.center?.[0] ?? -14.986));
    setManualLng(String(activeField.center?.[1] ?? 28.248));

    const fZones = state.zones
      .filter((z) => z.fieldId === activeField.id)
      .sort((a, b) => a.name.localeCompare(b.name));
    if (fZones.length >= 3 && fZones.length <= 5) {
      setZoneCount(fZones.length);
    }
    const nextAreas: Record<ZoneName, string> = {
      'Zone A': '2',
      'Zone B': '2',
      'Zone C': '2',
      'Zone D': '2',
      'Zone E': '2',
    };
    const defaultEqual = Number((activeField.areaHectares / 5).toFixed(2));
    ZONE_NAMES.forEach((zn) => {
      const existing = fZones.find((z) => z.name === zn);
      nextAreas[zn] = String(existing ? existing.areaHectares : defaultEqual);
    });
    setManualZoneAreas(nextAreas);
  }, [activeField?.id]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter: LatLngTuple = activeField?.center ?? [-14.986, 28.248];
    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 16,
      zoomControl: true,
    });

    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    osmLayer.addTo(map);
    tileLayerRef.current = osmLayer;

    layersGroupRef.current = L.layerGroup().addTo(map);
    drawGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer (OSM vs Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const nextTile =
      baseLayer === 'osm'
        ? L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19,
          })
        : L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            {
              attribution: 'Tiles &copy; Esri',
              maxZoom: 19,
            }
          );

    nextTile.addTo(map);
    tileLayerRef.current = nextTile;
  }, [baseLayer]);

  // Center map when selected field changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeField) return;
    if (activeField.boundary && activeField.boundary.length >= 3) {
      const bounds = L.latLngBounds(activeField.boundary);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
    } else if (activeField.center) {
      map.setView(activeField.center, 16);
    }
  }, [activeField?.id]);

  // Render field boundary + management zones onto Leaflet
  useEffect(() => {
    const group = layersGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!activeField) return;

    // Render field boundary
    if (activeField.boundary && activeField.boundary.length >= 3) {
      const fieldPoly = L.polygon(activeField.boundary, {
        color: '#14532d',
        weight: 3,
        dashArray: '6, 4',
        fillColor: '#bbf7d0',
        fillOpacity: 0.14,
      }).addTo(group);

      fieldPoly.bindPopup(
        `<div style="font-size:12px;"><strong>${activeField.name}</strong><br/>Crop: ${activeField.cropType}<br/>Area: ${activeField.areaHectares} ha</div>`
      );
    } else if (activeField.center) {
      L.circleMarker(activeField.center, {
        radius: 7,
        color: '#14532d',
        fillColor: '#15803d',
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${activeField.name}</strong> (${activeField.areaHectares} ha)`)
        .addTo(group);
    }

    // Render management zones
    activeZones.forEach((zone) => {
      if (zone.polygon && zone.polygon.length >= 3) {
        const pct = calculateZonePercentage(
          zone.name,
          zone.areaHectares,
          activeField.areaHectares
        );
        const zPoly = L.polygon(zone.polygon, {
          color: zone.color,
          weight: 2,
          fillColor: zone.color,
          fillOpacity: 0.35,
        }).addTo(group);

        zPoly.bindPopup(
          `<div style="font-size:12px;">
            <strong>${zone.name}</strong><br/>
            ${zone.description}<br/>
            Area: <strong>${zone.areaHectares} ha</strong> (${pct.valid ? pct.resultText : '—'})
          </div>`
        );

        // Permanent crisp zone label at centroid
        const center = getPolygonCenter(zone.polygon);
        L.marker(center, {
          interactive: false,
          icon: L.divIcon({
            className: 'fieldwise-zone-label',
            html: `<div style="background:rgba(255,255,255,0.92);border:1px solid ${zone.color};color:#0f2419;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.15);transform:translate(-50%,-50%);">${zone.name} (${zone.areaHectares} ha)</div>`,
            iconSize: [0, 0],
          }),
        }).addTo(group);
      }
    });
  }, [activeField, activeZones]);

  // Handle interactive map click drawing
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const container = map.getContainer();
    container.style.cursor = drawMode !== 'idle' ? 'crosshair' : '';

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (drawMode === 'idle') return;
      const point: LatLngTuple = [
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      ];
      setDraftPoints((prev) => [...prev, point]);
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
      container.style.cursor = '';
    };
  }, [drawMode]);

  // Render live draft polygon while drawing
  useEffect(() => {
    const drawGroup = drawGroupRef.current;
    if (!drawGroup) return;
    drawGroup.clearLayers();

    if (draftPoints.length === 0) return;

    const strokeColor =
      drawMode === 'zone_polygon' ? ZONE_COLORS[drawingTargetZone] : '#14532d';

    if (draftPoints.length >= 2) {
      L.polyline(draftPoints, {
        color: strokeColor,
        weight: 2.5,
        dashArray: '5, 5',
      }).addTo(drawGroup);
    }

    if (draftPoints.length >= 3) {
      L.polygon(draftPoints, {
        color: strokeColor,
        weight: 2,
        fillColor: strokeColor,
        fillOpacity: 0.25,
      }).addTo(drawGroup);
    }

    draftPoints.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: idx === 0 ? 6 : 4,
        color: '#ffffff',
        weight: 2,
        fillColor: strokeColor,
        fillOpacity: 1,
      }).addTo(drawGroup);
    });
  }, [draftPoints, drawMode, drawingTargetZone]);

  const draftAreaHa = useMemo(
    () => (draftPoints.length >= 3 ? calculatePolygonAreaHectares(draftPoints) : 0),
    [draftPoints]
  );

  const handleFinishDrawing = () => {
    if (!activeField) return;
    if (draftPoints.length < 3) {
      setSearchFeedback('Place at least 3 points on the map to form a polygon.');
      return;
    }

    const calculatedHa = calculatePolygonAreaHectares(draftPoints);
    const center = getPolygonCenter(draftPoints);

    if (drawMode === 'field_boundary') {
      const updatedArea = calculatedHa > 0 ? calculatedHa : activeField.areaHectares;
      onUpdateField({
        ...activeField,
        boundary: draftPoints,
        center,
        areaHectares: updatedArea,
        isSample: false,
      });

      // Regenerate zone polygons inside the newly drawn boundary if zones exist
      if (activeZones.length >= 3) {
        const stripMap = generateZoneStripPolygons(
          draftPoints,
          activeZones.map((z) => ({ name: z.name, areaHectares: z.areaHectares }))
        );
        onSaveZonesForField(
          activeField.id,
          activeZones.map((z) => ({
            ...z,
            polygon: stripMap[z.name] || z.polygon,
          }))
        );
      }

      showToast(`Saved ${activeField.name} boundary (${updatedArea} ha).`);
    } else if (drawMode === 'zone_polygon') {
      const existingZone = activeZones.find((z) => z.name === drawingTargetZone);
      const areaVal = calculatedHa > 0 ? calculatedHa : 1;

      let updatedZones: ManagementZone[];
      if (existingZone) {
        updatedZones = activeZones.map((z) =>
          z.name === drawingTargetZone
            ? { ...z, polygon: draftPoints, areaHectares: areaVal, isSample: false }
            : z
        );
      } else {
        updatedZones = [
          ...activeZones,
          {
            id: `zone_${activeField.id}_${drawingTargetZone.replace(/\s+/g, '_').toLowerCase()}`,
            fieldId: activeField.id,
            name: drawingTargetZone,
            color: ZONE_COLORS[drawingTargetZone],
            areaHectares: areaVal,
            description: `${drawingTargetZone} mapped polygon`,
            polygon: draftPoints,
          },
        ].sort((a, b) => a.name.localeCompare(b.name));
      }

      onSaveZonesForField(activeField.id, updatedZones);
      showToast(`Saved ${drawingTargetZone} polygon (${areaVal} ha).`);
    }

    setDrawMode('idle');
    setDraftPoints([]);
  };

  const handleApplyZonesOnMap = () => {
    if (!activeField) return;
    const selectedNames = ZONE_NAMES.slice(0, zoneCount);

    // Ensure field has a valid boundary rectangle around center if none drawn yet
    let boundary = activeField.boundary;
    if (!boundary || boundary.length < 3) {
      const [cLat, cLng] = activeField.center ?? [-14.986, 28.248];
      // Build a proportional square around center matching activeField.areaHectares
      const sideMeters = Math.sqrt(Math.max(activeField.areaHectares, 1) * 10000);
      const dLat = sideMeters / 2 / 111320;
      const dLng = sideMeters / 2 / (111320 * Math.cos((cLat * Math.PI) / 180));
      boundary = [
        [Number((cLat + dLat).toFixed(6)), Number((cLng - dLng).toFixed(6))],
        [Number((cLat + dLat).toFixed(6)), Number((cLng + dLng).toFixed(6))],
        [Number((cLat - dLat).toFixed(6)), Number((cLng + dLng).toFixed(6))],
        [Number((cLat - dLat).toFixed(6)), Number((cLng - dLng).toFixed(6))],
      ];
      onUpdateField({ ...activeField, boundary });
    }

    const zoneSpecs = selectedNames.map((name) => {
      const raw = parseFloat(manualZoneAreas[name]);
      const fallback = Number((activeField.areaHectares / zoneCount).toFixed(2));
      return {
        name,
        areaHectares: Number.isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : fallback,
      };
    });

    const polygons = generateZoneStripPolygons(boundary, zoneSpecs);

    const newZones: ManagementZone[] = zoneSpecs.map((spec) => {
      const existing = activeZones.find((z) => z.name === spec.name);
      return {
        id:
          existing?.id ??
          `zone_${activeField.id}_${spec.name.replace(/\s+/g, '_').toLowerCase()}`,
        fieldId: activeField.id,
        name: spec.name,
        color: ZONE_COLORS[spec.name],
        areaHectares: spec.areaHectares,
        description: existing?.description || `${spec.name} management area`,
        polygon: polygons[spec.name] || [],
        isSample: false,
      };
    });

    onSaveZonesForField(activeField.id, newZones);
    showToast(`Generated & saved ${zoneCount} management zones on map.`);
  };

  const handleEqualSplit = () => {
    if (!activeField) return;
    const perZone = Number((activeField.areaHectares / zoneCount).toFixed(2));
    const next = { ...manualZoneAreas };
    ZONE_NAMES.slice(0, zoneCount).forEach((name) => {
      next[name] = String(perZone);
    });
    setManualZoneAreas(next);
  };

  const handleLocationSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchBusy(true);
    setSearchFeedback('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchQuery.trim()
        )}`
      );
      if (!res.ok) throw new Error('Search request failed');
      const data = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (data.length === 0) {
        setSearchFeedback('No location match found. Try a nearby town or enter Lat/Lng coordinates.');
      } else {
        const lat = Number(parseFloat(data[0].lat).toFixed(6));
        const lng = Number(parseFloat(data[0].lon).toFixed(6));
        setManualLat(String(lat));
        setManualLng(String(lng));
        mapRef.current?.setView([lat, lng], 15);
        if (activeField) {
          onUpdateField({ ...activeField, center: [lat, lng] });
        }
        setSearchFeedback(`Moved map to: ${data[0].display_name}`);
      }
    } catch {
      setSearchFeedback(
        'Map search service is unreachable right now. Use the Latitude / Longitude jump below instead.'
      );
    } finally {
      setSearchBusy(false);
    }
  };

  const handleJumpToCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setSearchFeedback('Please enter valid Latitude (-90 to 90) and Longitude (-180 to 180).');
      return;
    }
    mapRef.current?.setView([lat, lng], 16);
    if (activeField) {
      onUpdateField({ ...activeField, center: [lat, lng] });
    }
    setSearchFeedback(`Centered on coordinates (${lat}, ${lng}).`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-green-800">
            GIS Workspace · OpenStreetMap &amp; Leaflet
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-green-950 sm:text-3xl">
            Field Mapping &amp; GIS Boundaries
          </h1>
        </div>

        {state.fields.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="map-field-select" className="text-xs font-semibold text-green-900">
              Field:
            </label>
            <select
              id="map-field-select"
              value={activeField?.id ?? ''}
              onChange={(e) => {
                setSelectedFieldId(e.target.value);
                setDrawMode('idle');
                setDraftPoints([]);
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

      {/* Search & Coordinate Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-green-200/80 bg-white p-4 lg:grid-cols-12">
        <form onSubmit={handleLocationSearch} className="flex gap-2 lg:col-span-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-green-800/60" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search town, district, or farm location..."
              className="w-full rounded-lg border border-green-200 pl-9 pr-3 py-2 text-sm text-green-950 focus:border-green-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searchBusy}
            className="rounded-lg bg-green-900 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-50 whitespace-nowrap"
          >
            {searchBusy ? 'Searching...' : 'Search'}
          </button>
        </form>

        <form onSubmit={handleJumpToCoords} className="flex flex-wrap items-center gap-2 lg:col-span-6 lg:justify-end">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-green-900">
            <Compass className="h-3.5 w-3.5" />
            Lat/Lng:
          </span>
          <input
            type="text"
            value={manualLat}
            onChange={(e) => setManualLat(e.target.value)}
            aria-label="Latitude"
            className="w-24 rounded-lg border border-green-200 px-2.5 py-1.5 font-mono text-xs tabular-nums text-green-950"
          />
          <input
            type="text"
            value={manualLng}
            onChange={(e) => setManualLng(e.target.value)}
            aria-label="Longitude"
            className="w-24 rounded-lg border border-green-200 px-2.5 py-1.5 font-mono text-xs tabular-nums text-green-950"
          />
          <button
            type="submit"
            className="rounded-lg border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-900 hover:bg-green-100 whitespace-nowrap"
          >
            Go
          </button>

          <div className="ml-2 flex items-center rounded-lg border border-green-200 bg-green-50/50 p-0.5">
            <button
              type="button"
              onClick={() => setBaseLayer('osm')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                baseLayer === 'osm'
                  ? 'bg-white text-green-950 shadow-sm'
                  : 'text-green-800 hover:text-green-950'
              }`}
            >
              OpenStreetMap
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                baseLayer === 'satellite'
                  ? 'bg-white text-green-950 shadow-sm'
                  : 'text-green-800 hover:text-green-950'
              }`}
            >
              Satellite
            </button>
          </div>
        </form>

        {searchFeedback && (
          <p className="lg:col-span-12 text-xs text-green-800">{searchFeedback}</p>
        )}
      </div>

      {/* Main Map + Control Sidebar */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Interactive Leaflet Map */}
        <div className="xl:col-span-8 flex flex-col rounded-xl border border-green-200/80 bg-white overflow-hidden">
          {/* Drawing Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-green-100 bg-green-50/60 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!activeField}
                onClick={() => {
                  setDrawMode('field_boundary');
                  setDraftPoints([]);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  drawMode === 'field_boundary'
                    ? 'bg-green-900 text-white'
                    : 'border border-green-300 bg-white text-green-950 hover:bg-green-50'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                Draw Field Boundary
              </button>

              <div className="inline-flex items-center gap-1">
                <select
                  aria-label="Select zone to draw"
                  value={drawingTargetZone}
                  onChange={(e) => setDrawingTargetZone(e.target.value as ZoneName)}
                  className="rounded-lg border border-green-300 bg-white px-2 py-1.5 text-xs font-medium text-green-950"
                >
                  {ZONE_NAMES.map((zn) => (
                    <option key={zn} value={zn}>
                      {zn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!activeField}
                  onClick={() => {
                    setDrawMode('zone_polygon');
                    setDraftPoints([]);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    drawMode === 'zone_polygon'
                      ? 'bg-green-900 text-white'
                      : 'border border-green-300 bg-white text-green-950 hover:bg-green-50'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Draw Zone Polygon
                </button>
              </div>
            </div>

            {drawMode !== 'idle' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-green-950 tabular-nums">
                  {draftPoints.length} pts {draftAreaHa > 0 ? `· ${draftAreaHa} ha` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setDraftPoints((p) => p.slice(0, -1))}
                  disabled={draftPoints.length === 0}
                  className="inline-flex items-center gap-1 rounded border border-green-300 bg-white px-2 py-1 text-xs font-medium text-green-900 disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleFinishDrawing}
                  disabled={draftPoints.length < 3}
                  className="inline-flex items-center gap-1 rounded bg-green-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-900 disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Polygon
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawMode('idle');
                    setDraftPoints([]);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-700"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            )}
          </div>

          {drawMode !== 'idle' && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-950">
              <strong>Drawing Mode Active:</strong> Click points on the map to outline{' '}
              {drawMode === 'field_boundary'
                ? `${activeField?.name ?? 'the field'} boundary`
                : drawingTargetZone}
              . Place at least 3 vertices, then click <strong>Save Polygon</strong>.
            </div>
          )}

          {/* Map Element */}
          <div
            ref={mapContainerRef}
            className="h-[440px] w-full sm:h-[520px]"
            aria-label="Interactive Leaflet agricultural field map"
          />
        </div>

        {/* Right Panel: Simplified Manual Zone Subdivision & Legend */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-xl border border-green-200/80 bg-white p-4 space-y-4">
            <div className="border-b border-green-100 pb-3">
              <h2 className="text-base font-semibold text-green-950">
                Zone Mapping &amp; Area Calculator
              </h2>
              <p className="mt-0.5 text-xs text-green-800/75">
                Divide the field into 3–5 coloured management zones or adjust zone hectares manually.
              </p>
            </div>

            {!activeField ? (
              <div className="py-6 text-center text-xs text-green-800/80">
                <MapPin className="mx-auto mb-2 h-6 w-6 text-green-700/60" />
                Register a field in Farm Management first to map its zones.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-green-900">Number of Zones (3–5):</span>
                  <div className="flex items-center gap-1 rounded-lg border border-green-200 bg-green-50 p-0.5">
                    {[3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setZoneCount(cnt)}
                        className={`rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                          zoneCount === cnt
                            ? 'bg-green-900 text-white'
                            : 'text-green-900 hover:bg-white'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-green-900">
                      Field Area: <span className="font-mono">{activeField.areaHectares} ha</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleEqualSplit}
                      className="text-xs font-semibold text-green-800 underline underline-offset-2 hover:text-green-950"
                    >
                      Split Equally
                    </button>
                  </div>

                  {ZONE_NAMES.slice(0, zoneCount).map((name) => {
                    const val = parseFloat(manualZoneAreas[name]) || 0;
                    const pct = calculateZonePercentage(name, val, activeField.areaHectares);
                    return (
                      <div
                        key={name}
                        className="flex items-center justify-between gap-2 rounded-lg border border-green-100 bg-green-50/30 px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3.5 w-3.5 rounded-sm shrink-0"
                            style={{ backgroundColor: ZONE_COLORS[name] }}
                          />
                          <span className="text-xs font-semibold text-green-950">{name}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            aria-label={`${name} area in hectares`}
                            value={manualZoneAreas[name]}
                            onChange={(e) =>
                              setManualZoneAreas((prev) => ({
                                ...prev,
                                [name]: e.target.value,
                              }))
                            }
                            className="w-20 rounded border border-green-200 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-green-950"
                          />
                          <span className="text-xs text-green-800/80">ha</span>
                          <span className="w-14 text-right font-mono text-xs font-semibold tabular-nums text-green-900">
                            {pct.valid ? pct.resultText : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleApplyZonesOnMap}
                  className="w-full rounded-lg bg-green-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800 transition-colors"
                >
                  Apply &amp; Save {zoneCount} Zones to Map
                </button>
              </>
            )}
          </div>

          {/* Saved Zones Legend */}
          {activeField && activeZones.length > 0 && (
            <div className="rounded-xl border border-green-200/80 bg-white p-4">
              <h3 className="text-sm font-semibold text-green-950">
                Saved Zones on {activeField.name}
              </h3>
              <ul className="mt-2.5 divide-y divide-green-50 text-xs">
                {activeZones.map((z) => {
                  const pct = calculateZonePercentage(
                    z.name,
                    z.areaHectares,
                    activeField.areaHectares
                  );
                  return (
                    <li key={z.id} className="flex items-center justify-between py-2">
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <span
                          className="h-3 w-3 rounded-sm shrink-0"
                          style={{ backgroundColor: z.color }}
                        />
                        <span className="font-semibold text-green-950 whitespace-nowrap">
                          {z.name}
                        </span>
                        <span className="truncate text-green-800/75">{z.description}</span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-green-900 whitespace-nowrap">
                        {z.areaHectares} ha ({pct.valid ? pct.resultText : '—'})
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
