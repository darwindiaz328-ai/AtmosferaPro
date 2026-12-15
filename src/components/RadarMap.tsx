import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleDot, Crosshair, Layers, Pause, Play } from 'lucide-react';
import type { LocationInfo, RainViewerFrame, RainViewerResponse } from '../types/weather';

interface RadarMapProps {
  location: LocationInfo;
  rainViewer: RainViewerResponse | null;
  expanded?: boolean;
}

type BaseMapMode = 'dark' | 'topo' | 'sat';

const BASE_TILE_URLS: Record<BaseMapMode, { url: string; attribution: string; label: string }> = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    label: 'Oscuro',
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap &copy; OpenTopoMap',
    label: 'Topo',
  },
  sat: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    label: 'Sat',
  },
};

export const RadarMap: React.FC<RadarMapProps> = ({
  location,
  rainViewer,
  expanded = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const ringsRef = useRef<L.LayerGroup | null>(null);

  const [baseMode, setBaseMode] = useState<BaseMapMode>('dark');
  const [playing, setPlaying] = useState(false);
  const [showRings, setShowRings] = useState(true);

  const frames: Array<RainViewerFrame & { kind: 'past' | 'nowcast' }> = useMemo(() => {
    if (!rainViewer?.radar) return [];
    const past = (rainViewer.radar.past ?? []).map((f) => ({ ...f, kind: 'past' as const }));
    const nowcast = (rainViewer.radar.nowcast ?? []).map((f) => ({ ...f, kind: 'nowcast' as const }));
    return [...past, ...nowcast];
  }, [rainViewer]);

  const [frameIndex, setFrameIndex] = useState<number>(0);

  useEffect(() => {
    if (frames.length > 0) {
      const lastPastIdx = frames.reduce((acc, f, idx) => (f.kind === 'past' ? idx : acc), 0);
      setFrameIndex(lastPastIdx);
    }
  }, [frames]);

  useEffect(() => {
    if (!containerRef.current) return;
    const lat = Number.isFinite(location.latitude) ? location.latitude : 10.4806;
    const lon = Number.isFinite(location.longitude) ? location.longitude : -66.9036;

    const map = L.map(containerRef.current, {
      center: [lat, lon],
      zoom: 7,
      zoomControl: false,
      attributionControl: true,
    });

    const baseCfg = BASE_TILE_URLS[baseMode];
    const baseLayer = L.tileLayer(baseCfg.url, {
      attribution: baseCfg.attribution,
      maxZoom: 18,
    }).addTo(map);

    const marker = L.circleMarker([lat, lon], {
      radius: 7,
      color: '#38bdf8',
      weight: 2.5,
      fillColor: '#0ea5e9',
      fillOpacity: 0.75,
    })
      .bindTooltip(`${location.name}`, { direction: 'top' })
      .addTo(map);

    const ringsGroup = L.layerGroup().addTo(map);
    [10, 25, 50].forEach((km) => {
      L.circle([lat, lon], {
        radius: km * 1000,
        color: '#38bdf8',
        weight: 1,
        opacity: 0.34,
        fillOpacity: 0,
        dashArray: '4 6',
        interactive: false,
      })
        .bindTooltip(`${km} km`, { permanent: false, direction: 'right' })
        .addTo(ringsGroup);
    });

    mapRef.current = map;
    baseLayerRef.current = baseLayer;
    markerRef.current = marker;
    ringsRef.current = ringsGroup;

    const resizeTimer1 = window.setTimeout(() => map.invalidateSize(), 150);
    const resizeTimer2 = window.setTimeout(() => map.invalidateSize(), 450);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer1);
      window.clearTimeout(resizeTimer2);
      ro?.disconnect();
      ringsRef.current = null;
      radarLayerRef.current = null;
      baseLayerRef.current = null;
      markerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const lat = Number.isFinite(location.latitude) ? location.latitude : 10.4806;
    const lon = Number.isFinite(location.longitude) ? location.longitude : -66.9036;
    map.setView([lat, lon], Math.max(map.getZoom(), 7), {
      animate: true,
    });
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lon]);
      markerRef.current.setTooltipContent(`${location.name}`);
    }
    if (ringsRef.current) {
      ringsRef.current.clearLayers();
      if (showRings) {
        [10, 25, 50].forEach((km) => {
          L.circle([lat, lon], {
            radius: km * 1000,
            color: '#38bdf8',
            weight: 1,
            opacity: 0.34,
            fillOpacity: 0,
            dashArray: '4 6',
            interactive: false,
          }).addTo(ringsRef.current!);
        });
      }
    }
  }, [location.latitude, location.longitude, location.name, showRings]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const cfg = BASE_TILE_URLS[baseMode];
    baseLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [baseMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }

    const host = rainViewer?.host;
    const frame = frames[frameIndex];
    if (!host || !frame) return;

    const url = `${host}${frame.path}/256/{z}/{x}/{y}/6/1_1.png`;
    radarLayerRef.current = L.tileLayer(url, {
      opacity: 0.72,
      maxNativeZoom: 7,
      maxZoom: 18,
      zIndex: 400,
    }).addTo(map);
  }, [rainViewer?.host, frames, frameIndex]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length);
    }, 650);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const activeFrame = frames[frameIndex];
  const frameTimeLabel =
    activeFrame && Number.isFinite(activeFrame.time)
      ? new Intl.DateTimeFormat('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(activeFrame.time * 1000))
      : frames.length === 0
      ? 'Sin señal'
      : '—';

  return (
    <section className="radar-fullscreen-card glass-panel">
      <div
        ref={containerRef}
        className={`radar-leaflet-box ${expanded ? 'radar-map-fullscreen' : ''}`}
      />

      {/* Controles flotantes superiores */}
      <div className="radar-overlay-top">
        <div className="segmented-mini radar-glass-bar" role="group" aria-label="Mapa base">
          <Layers size={13} className="text-muted" />
          {(Object.keys(BASE_TILE_URLS) as BaseMapMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={baseMode === mode ? 'active' : ''}
              onClick={() => setBaseMode(mode)}
            >
              {BASE_TILE_URLS[mode].label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className={`btn-ghost btn-sm radar-glass-bar ${showRings ? 'ring-btn-active' : ''}`}
            onClick={() => setShowRings((v) => !v)}
            title="Mostrar/ocultar anillos de distancia 10, 25 y 50 km"
          >
            <CircleDot size={13} className="text-sky" />
            <span>10–50 km</span>
          </button>

          <button
            type="button"
            className="btn-ghost btn-sm radar-glass-bar"
            onClick={() => mapRef.current?.setView([location.latitude, location.longitude], 7, { animate: true })}
            title="Recentrar mapa en la zona"
          >
            <Crosshair size={14} className="text-sky" />
            <span>Centrar</span>
          </button>
        </div>
      </div>

      {/* Controles flotantes inferiores */}
      <div className="radar-overlay-bottom radar-glass-bar">
        <div className="radar-overlay-timeline">
          <button
            type="button"
            className="btn-play btn-play-compact"
            onClick={() => setPlaying((p) => !p)}
            disabled={frames.length <= 1}
            aria-label={playing ? 'Pausar radar' : 'Animar radar'}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0, frames.length - 1)}
            value={frameIndex}
            disabled={frames.length <= 1}
            onChange={(e) => {
              setPlaying(false);
              setFrameIndex(Number(e.target.value));
            }}
            aria-label="Línea temporal del radar"
            className="radar-slider"
          />

          <div className="radar-time-badge mono">
            <strong>{frameTimeLabel}</strong>
            {activeFrame && (
              <span className={`frame-tag ${activeFrame.kind === 'nowcast' ? 'tag-nowcast' : 'tag-past'}`}>
                {activeFrame.kind === 'nowcast' ? 'Prev.' : 'Real'}
              </span>
            )}
          </div>
        </div>

        <div className="radar-mini-legend">
          <span className="legend-item"><i style={{ background: '#38bdf8' }} /> Débil</span>
          <span className="legend-item"><i style={{ background: '#22c55e' }} /> Mod.</span>
          <span className="legend-item"><i style={{ background: '#facc15' }} /> Fuerte</span>
          <span className="legend-item"><i style={{ background: '#ef4444' }} /> Tormenta</span>
        </div>
      </div>
    </section>
  );
};

export default RadarMap;
