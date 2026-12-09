import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Bookmark, Download, LayoutGrid, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { LocationInfo, UnitSystem, WeatherDataBundle } from './types/weather';
import {
  detectUserLocation,
  fetchFullWeather,
  loadSavedLocations,
  refreshAutoGpsLocation,
  saveLocationsList,
} from './services/weatherApi';
import {
  computeBarometricTrend,
  computeModelConsensus,
  convertTempValue,
  evaluateWeatherAlerts,
  formatPressure,
  formatSpeed,
  formatTemp,
  generateExpertDiagnosis,
  getCardinalDirection,
  getTempUnitSymbol,
  getWmoInfo,
} from './utils/meteoPhysics';
import {
  initNativeShell,
  isNativeApp,
  pinNativeWeatherWidget,
  syncNativeWeatherWidget,
  triggerHaptic,
} from './utils/nativeBridge';
import { TopBar } from './components/TopBar';
import { AlertBanner } from './components/AlertBanner';
import { HeroCurrentWeather } from './components/HeroCurrentWeather';
import { HourlyForecastChart } from './components/HourlyForecastChart';
import { AtmosphericMetricsGrid } from './components/AtmosphericMetricsGrid';
import { MobileBottomNav, type AppTab } from './components/MobileBottomNav';

const RadarMap = lazy(() => import('./components/RadarMap'));
const DailyForecast = lazy(() => import('./components/DailyForecast'));
const ModelComparisonPanel = lazy(() => import('./components/ModelComparisonPanel'));
const LocationSearchModal = lazy(() => import('./components/LocationSearchModal'));

const AUTO_REFRESH_SECONDS = 600;

interface DeferredInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function getAtmosphereClass(bundle: WeatherDataBundle | null): string {
  if (!bundle) return 'atmo-clear-day';
  const { weather_code, is_day } = bundle.forecast.current;
  const cat = getWmoInfo(weather_code).category;
  if (cat === 'storm') return 'atmo-storm';
  if (cat === 'rain' || cat === 'drizzle') return 'atmo-rain';
  if (cat === 'fog') return 'atmo-fog';
  if (cat === 'cloudy') return is_day ? 'atmo-cloudy' : 'atmo-clear-night';
  return is_day ? 'atmo-clear-day' : 'atmo-clear-night';
}

export function App() {
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [savedLocations, setSavedLocations] = useState<LocationInfo[]>(() => loadSavedLocations());
  const [bundle, setBundle] = useState<WeatherDataBundle | null>(null);
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [activeTab, setActiveTab] = useState<AppTab>('now');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [secondsToRefresh, setSecondsToRefresh] = useState<number>(AUTO_REFRESH_SECONDS);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState<boolean>(false);
  const [pullDistance, setPullDistance] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);
  const lastFetchedMsRef = useRef<number>(0);
  const pullStartYRef = useRef<number | null>(null);

  useEffect(() => {
    initNativeShell();

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as DeferredInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setAppInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    triggerHaptic('medium');
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      setAppInstalled(true);
    }
  };

  const loadWeatherForLocation = useCallback(async (loc: LocationInfo) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchFullWeather(loc, controller.signal);
      if (controller.signal.aborted) return;
      setBundle(data);
      setLocation({
        ...loc,
        elevation: data.forecast.elevation,
        timezone: data.forecast.timezone,
      });
      lastFetchedMsRef.current = Date.now();
      setSecondsToRefresh(AUTO_REFRESH_SECONDS);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error al consultar la telemetría meteorológica.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // Carga inicial automática
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const detected = await detectUserLocation(false);
        if (!active) return;
        await loadWeatherForLocation(detected);
      } catch {
        if (active) {
          setErrorMsg('No se pudo determinar la ubicación inicial.');
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [loadWeatherForLocation]);

  const refreshWithSmartGps = useCallback(
    async (baseLoc: LocationInfo) => {
      const updatedLoc = await refreshAutoGpsLocation(baseLoc);
      await loadWeatherForLocation(updatedLoc);
    },
    [loadWeatherForLocation]
  );

  // Temporizador de bajo consumo (30s) + GPS inteligente cada 10 min + pausa en segundo plano
  useEffect(() => {
    if (!location) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setSecondsToRefresh((prev) => {
        if (prev <= 30) {
          refreshWithSmartGps(location);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 30;
      });
    }, 30000);

    const onVisibility = () => {
      if (!document.hidden && lastFetchedMsRef.current > 0) {
        const elapsedSec = (Date.now() - lastFetchedMsRef.current) / 1000;
        if (elapsedSec >= AUTO_REFRESH_SECONDS) {
          refreshWithSmartGps(location);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [location, refreshWithSmartGps]);

  const handleChangeTab = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDetectGps = async () => {
    setNoticeMsg(null);
    setLoading(true);
    try {
      const gpsLoc = await detectUserLocation(true);
      await loadWeatherForLocation(gpsLoc);
    } catch {
      setNoticeMsg('Permiso GPS no disponible; usando localización por red/IP.');
      try {
        const fallbackLoc = await detectUserLocation(false);
        await loadWeatherForLocation(fallbackLoc);
      } catch {
        setLoading(false);
      }
    }
  };

  const handleToggleSaveLocation = (loc: LocationInfo) => {
    const exists = savedLocations.some(
      (s) =>
        Math.abs(s.latitude - loc.latitude) < 0.02 &&
        Math.abs(s.longitude - loc.longitude) < 0.02
    );
    const updated = exists
      ? savedLocations.filter(
          (s) =>
            !(
              Math.abs(s.latitude - loc.latitude) < 0.02 &&
              Math.abs(s.longitude - loc.longitude) < 0.02
            )
        )
      : [{ ...loc, source: 'saved' as const }, ...savedLocations];
    setSavedLocations(updated);
    saveLocationsList(updated);
  };

  const handleRemoveSavedLocation = (loc: LocationInfo) => {
    const updated = savedLocations.filter(
      (s) =>
        !(
          Math.abs(s.latitude - loc.latitude) < 0.02 &&
          Math.abs(s.longitude - loc.longitude) < 0.02
        )
    );
    setSavedLocations(updated);
    saveLocationsList(updated);
  };

  const handleCycleFavorite = (dir: 1 | -1) => {
    if (savedLocations.length < 2) return;
    const currentIdx = location
      ? savedLocations.findIndex(
          (s) =>
            Math.abs(s.latitude - location.latitude) < 0.02 &&
            Math.abs(s.longitude - location.longitude) < 0.02
        )
      : -1;
    const nextIdx =
      currentIdx === -1
        ? 0
        : (currentIdx + dir + savedLocations.length) % savedLocations.length;
    loadWeatherForLocation({ ...savedLocations[nextIdx], source: 'saved' });
  };

  const trend = useMemo(() => {
    if (!bundle) return null;
    return computeBarometricTrend(
      bundle.forecast.hourly.time,
      bundle.forecast.hourly.pressure_msl,
      bundle.forecast.current.time
    );
  }, [bundle]);

  const consensus = useMemo(() => {
    if (!bundle) return null;
    return computeModelConsensus(bundle.multiModel, bundle.forecast.current.time);
  }, [bundle]);

  const alerts = useMemo(() => {
    if (!bundle || !trend) return [];
    return evaluateWeatherAlerts(bundle, trend);
  }, [bundle, trend]);

  const diagnosis = useMemo(() => {
    if (!bundle || !trend || !consensus) return '';
    return generateExpertDiagnosis(bundle, trend, consensus, alerts);
  }, [bundle, trend, consensus, alerts]);

  const lastUpdatedLabel = useMemo(() => {
    if (!bundle?.fetchedAt) return '—';
    return new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(bundle.fetchedAt));
  }, [bundle?.fetchedAt]);

  const atmoClass = useMemo(() => getAtmosphereClass(bundle), [bundle]);

  // Sincronizar automáticamente la tarjeta actual con el widget nativo de Android
  useEffect(() => {
    if (!location || !bundle || !trend || !consensus) return;
    const { current, daily } = bundle.forecast;
    const wmo = getWmoInfo(current.weather_code);
    syncNativeWeatherWidget({
      city: location.name,
      temp: convertTempValue(current.temperature_2m, units).toFixed(1),
      unit: getTempUnitSymbol(units),
      condition: wmo.label,
      feelsLike: `Sensación ${formatTemp(current.apparent_temperature, units, 1)}`,
      maxTemp: `↑ Máx ${formatTemp(daily.temperature_2m_max[0], units, 0)}`,
      minTemp: `↓ Mín ${formatTemp(daily.temperature_2m_min[0], units, 0)}`,
      humidity: `${Math.round(current.relative_humidity_2m)}%`,
      clouds: `Nubes ${Math.round(current.cloud_cover)}%`,
      windSpeed: formatSpeed(current.wind_speed_10m, units),
      windDir: `VIENTO ${getCardinalDirection(current.wind_direction_10m)}`,
      windGust: `Racha ${formatSpeed(current.wind_gusts_10m, units)}`,
      pressure: formatPressure(current.pressure_msl, units),
      pressureTrend: `${trend.delta3h >= 0 ? '▲ +' : '▼ '}${trend.delta3h.toFixed(1)} hPa`,
      confidence: `${consensus.confidenceScore}%`,
      iconKey: wmo.iconKey,
      isDay: current.is_day,
      latitude: location.latitude,
      longitude: location.longitude,
      autoLocation: location.source === 'gps' || location.source === 'ip',
      unitSystem: units,
      updatedAt: lastUpdatedLabel,
    });
  }, [location, bundle, trend, consensus, units, lastUpdatedLabel]);

  const handlePinWidget = async () => {
    const res = await pinNativeWeatherWidget();
    setNoticeMsg(res.message);
  };

  const lazyFallback = (
    <div className="loading-stage glass-panel loading-compact">
      <Loader2 size={24} className="spin text-sky" />
      <span>Cargando módulo…</span>
    </div>
  );

  return (
    <div
      className="app-shell"
      onTouchStart={(e) => {
        if (activeTab === 'radar') return;
        if (window.scrollY <= 2 && e.touches.length === 1) {
          pullStartYRef.current = e.touches[0].clientY;
        }
      }}
      onTouchMove={(e) => {
        if (pullStartYRef.current == null || activeTab === 'radar') return;
        const dy = e.touches[0].clientY - pullStartYRef.current;
        if (dy > 12 && window.scrollY <= 2) {
          setPullDistance(Math.min(84, dy * 0.55));
        } else {
          setPullDistance(0);
        }
      }}
      onTouchEnd={() => {
        if (pullDistance >= 52 && location && !loading) {
          triggerHaptic('medium');
          loadWeatherForLocation(location);
        }
        pullStartYRef.current = null;
        setPullDistance(0);
      }}
    >
      <div className={`bg-atmosphere ${atmoClass}`} aria-hidden="true" />
      <div className="app-container">
        {pullDistance > 8 && (
          <div className="pull-indicator glass-panel" style={{ height: `${Math.round(pullDistance)}px` }}>
            <RefreshCw size={15} className={pullDistance >= 52 ? 'text-sky spin' : 'text-dim'} />
            <span>{pullDistance >= 52 ? 'Suelta para actualizar' : 'Desliza para actualizar'}</span>
          </div>
        )}

        <TopBar
          currentLocation={location}
          units={units}
          loading={loading}
          lastUpdatedLabel={lastUpdatedLabel}
          secondsToRefresh={secondsToRefresh}
          hasMultipleFavorites={savedLocations.length >= 2}
          onOpenLocationModal={() => setSearchModalOpen(true)}
          onCycleFavorite={handleCycleFavorite}
          onDetectGps={handleDetectGps}
          onChangeUnits={setUnits}
          onManualRefresh={() => location && loadWeatherForLocation(location)}
        />

        {!isNativeApp() && installPrompt && !appInstalled && (
          <div className="notice-banner glass-panel" style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: '#bae6fd' }}>
            <span>Instala AtmósferaPro en pantalla completa.</span>
            <button type="button" className="btn-primary btn-sm" onClick={handleInstallApp}>
              Instalar App
            </button>
          </div>
        )}

        {noticeMsg && (
          <div className="notice-banner glass-panel">
            <span>{noticeMsg}</span>
            <button type="button" onClick={() => setNoticeMsg(null)}>
              Cerrar
            </button>
          </div>
        )}

        {loading && !bundle ? (
          <div className="loading-stage glass-panel">
            <Loader2 size={34} className="spin text-sky" />
            <h2>Sincronizando telemetría atmosférica…</h2>
            <p>ECMWF IFS · NOAA GFS · DWD ICON · CAMS · RainViewer</p>
          </div>
        ) : errorMsg && !bundle ? (
          <div className="error-stage glass-panel">
            <AlertCircle size={34} className="text-red" />
            <h2>Error de telemetría</h2>
            <p>{errorMsg}</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => location && loadWeatherForLocation(location)}
            >
              <RefreshCw size={15} />
              <span>Reintentar conexión</span>
            </button>
          </div>
        ) : (
          location &&
          bundle &&
          trend &&
          consensus && (
            <main className="dashboard-main tab-transition" key={activeTab}>
              {activeTab === 'now' && (
                <>
                  <AlertBanner alerts={alerts} fromCache={bundle.fromCache} />
                  <HeroCurrentWeather
                    location={location}
                    bundle={bundle}
                    trend={trend}
                    consensus={consensus}
                    diagnosis={diagnosis}
                    units={units}
                    lastUpdatedLabel={lastUpdatedLabel}
                    onJumpToModels={() => {
                      triggerHaptic('light');
                      handleChangeTab('models');
                    }}
                    onPinWidget={handlePinWidget}
                  />
                  <HourlyForecastChart forecast={bundle.forecast} units={units} />
                </>
              )}

              {activeTab === 'radar' && (
                <Suspense fallback={lazyFallback}>
                  <RadarMap location={location} rainViewer={bundle.rainViewer} expanded />
                </Suspense>
              )}

              {activeTab === 'sensors' && (
                <AtmosphericMetricsGrid
                  forecast={bundle.forecast}
                  airQuality={bundle.airQuality}
                  trend={trend}
                  units={units}
                />
              )}

              {activeTab === 'daily' && (
                <Suspense fallback={lazyFallback}>
                  <DailyForecast forecast={bundle.forecast} units={units} />
                </Suspense>
              )}

              {activeTab === 'models' && (
                <>
                  <Suspense fallback={lazyFallback}>
                    <ModelComparisonPanel consensus={consensus} units={units} />
                  </Suspense>

                  <section className="panel-card panel-compact glass-panel">
                    <div className="panel-header panel-header-tight">
                      <div className="panel-title-wrap">
                        <SlidersHorizontal size={17} className="text-sky" />
                        <h2>Configuración y Reporte</h2>
                      </div>
                    </div>

                    <div className="settings-mobile-grid">
                      <div className="settings-block">
                        <span className="small-lbl">Sistema de Unidades</span>
                        <div className="unit-segmented" role="group" aria-label="Unidades operacionales">
                          <button
                            type="button"
                            className={units === 'metric' ? 'active' : ''}
                            onClick={() => {
                              triggerHaptic('light');
                              setUnits('metric');
                            }}
                          >
                            Métrico (°C, km/h)
                          </button>
                          <button
                            type="button"
                            className={units === 'imperial' ? 'active' : ''}
                            onClick={() => {
                              triggerHaptic('light');
                              setUnits('imperial');
                            }}
                          >
                            Imperial (°F, mph)
                          </button>
                          <button
                            type="button"
                            className={units === 'aviation' ? 'active' : ''}
                            onClick={() => {
                              triggerHaptic('light');
                              setUnits('aviation');
                            }}
                          >
                            Aero (kt)
                          </button>
                        </div>
                      </div>

                      <div className="settings-actions-row">
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            triggerHaptic('light');
                            setSearchModalOpen(true);
                          }}
                        >
                          <Bookmark size={15} />
                          <span>Favoritas ({savedLocations.length})</span>
                        </button>

                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            triggerHaptic('medium');
                            handlePinWidget();
                          }}
                        >
                          <LayoutGrid size={15} />
                          <span>Añadir Widget al Inicio</span>
                        </button>

                        {!isNativeApp() && installPrompt && !appInstalled && (
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={handleInstallApp}
                          >
                            <Download size={15} />
                            <span>Instalar App</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={async () => {
                            triggerHaptic('medium');
                            try {
                              if ('caches' in window) {
                                const keys = await caches.keys();
                                await Promise.all(keys.map((k) => caches.delete(k)));
                              }
                              if ('serviceWorker' in navigator) {
                                const regs = await navigator.serviceWorker.getRegistrations();
                                await Promise.all(regs.map((r) => r.update()));
                              }
                            } catch {
                              // Continuar con recarga forzada
                            }
                            window.location.reload();
                          }}
                        >
                          <RefreshCw size={15} />
                          <span>Comprobar actualización</span>
                        </button>
                      </div>
                    </div>

                    <div className="models-footnote">
                      AtmósferaPro v1.4 · Widget 10 min + GPS pasivo · OTA activa.
                    </div>
                  </section>
                </>
              )}
            </main>
          )
        )}
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        alertCount={alerts.length}
      />

      {searchModalOpen && (
        <Suspense fallback={null}>
          <LocationSearchModal
            open={searchModalOpen}
            currentLocation={location}
            savedLocations={savedLocations}
            onClose={() => setSearchModalOpen(false)}
            onSelectLocation={(loc) => {
              setNoticeMsg(null);
              loadWeatherForLocation(loc);
            }}
            onDetectGps={handleDetectGps}
            onToggleSaveLocation={handleToggleSaveLocation}
            onRemoveSavedLocation={handleRemoveSavedLocation}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
