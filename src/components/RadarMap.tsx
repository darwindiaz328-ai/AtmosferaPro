import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Layers, Pause, Play, Radar } from 'lucide-react';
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
    label: 'Satélite',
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

  const [baseMode, setBaseMode] = useState<BaseMapMode>('dark');
  const [playing, setPlaying] = useState(false);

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

  // Inicializar mapa Leaflet limpio
  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [location.latitude, location.longitude],
      zoom: 7,
      zoomControl: true,
      attributionControl: true,
    });

    const baseCfg = BASE_TILE_URLS[baseMode];
    const baseLayer = L.tileLayer(baseCfg.url, {
      attribution: baseCfg.attribution,
      maxZoom: 18,
    }).addTo(map);

    const marker = L.circleMarker([location.latitude, location.longitude], {
      radius: 7,
      color: '#38bdf8',
      weight: 2.5,
      fillColor: '#0ea5e9',
      fillOpacity: 0.75,
    })
      .bindTooltip(`${location.name} (${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°)`, {
        direction: 'top',
      })
      .addTo(map);

    mapRef.current = map;
    baseLayerRef.current = baseLayer;
    markerRef.current = marker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      radarLayerRef.current = null;
      baseLayerRef.current = null;
      markerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
    // Solo al montar/desmontar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  // Actualizar vista y marcador al cambiar de ubicación
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([location.latitude, location.longitude], Math.max(map.getZoom(), 7), {
      animate: true,
    });
    if (markerRef.current) {
      markerRef.current.setLatLng([location.latitude, location.longitude]);
      markerRef.current.setTooltipContent(
        `${location.name} (${location.latitude.toFixed(2)}°, ${location.longitude.toFixed(2)}°)`
      );
    }
  }, [location.latitude, location.longitude, location.name]);

  // Cambiar capa base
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

  // Actualizar frame de radar RainViewer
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

  // Animación Play/Pausa
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length);
    }, 650);
    return () => window.clearInterval(id);
  }, [playing, frames.length]);

  const activeFrame = frames[frameIndex];
  const frameTimeLabel = activeFrame
    ? new Intl.DateTimeFormat('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: 'short',
      }).format(new Date(activeFrame.time * 1000))
    : 'Sin barrido';

  return (
    <section className="panel-card glass-panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Radar size={18} className="text-sky" />
          <div>
            <h2>Radar Meteorológico Doppler en Vivo</h2>
            <p className="panel-subtitle">Reflectividad de precipitación en tiempo real · RainViewer + Capas</p>
          </div>
        </div>

        <div className="radar-top-controls">
          <div className="segmented-mini" role="group" aria-label="Mapa base">
            <Layers size={14} className="text-muted" />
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

          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => mapRef.current?.setView([location.latitude, location.longitude], 7, { animate: true })}
            title="Recentrar mapa en la zona"
          >
            <Crosshair size={14} />
            <span>Recentrar</span>
          </button>
        </div>
      </div>

      <div className="radar-map-wrapper">
        <div
          ref={containerRef}
          className={`radar-leaflet-box ${expanded ? 'radar-map-expanded' : ''}`}
        />
        <div className="radar-legend">
          <span className="legend-title">Intensidad:</span>
          <span className="legend-item">
            <i style={{ background: '#38bdf8' }} /> Ligera
          </span>
          <span className="legend-item">
            <i style={{ background: '#22c55e' }} /> Moderada
          </span>
          <span className="legend-item">
            <i style={{ background: '#facc15' }} /> Fuerte
          </span>
          <span className="legend-item">
            <i style={{ background: '#ef4444' }} /> Tormenta
          </span>
        </div>
      </div>

      <div className="radar-timeline">
        <button
          type="button"
          className="btn-play"
          onClick={() => setPlaying((p) => !p)}
          disabled={frames.length <= 1}
          title={playing ? 'Pausar animación de radar' : 'Reproducir animación de radar'}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
          <span>{playing ? 'Pausar' : 'Animar'}</span>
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
          <span>{frameTimeLabel}</span>
          {activeFrame && (
            <span className={`frame-tag ${activeFrame.kind === 'nowcast' ? 'tag-nowcast' : 'tag-past'}`}>
              {activeFrame.kind === 'nowcast' ? 'Pronóstico' : 'Observado'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
};
