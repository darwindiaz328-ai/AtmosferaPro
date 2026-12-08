import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Bookmark, Download, FileText, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { LocationInfo, UnitSystem, WeatherDataBundle } from './types/weather';
import {
  detectUserLocation,
  fetchFullWeather,
  loadSavedLocations,
  saveLocationsList,
} from './services/weatherApi';
import {
  computeBarometricTrend,
  computeModelConsensus,
  evaluateWeatherAlerts,
  generateExpertDiagnosis,
  generateWeatherBulletin,
} from './utils/meteoPhysics';
import { initNativeShell, triggerHaptic } from './utils/nativeBridge';
import { TopBar } from './components/TopBar';
import { AlertBanner } from './components/AlertBanner';
import { HeroCurrentWeather } from './components/HeroCurrentWeather';
import { RadarMap } from './components/RadarMap';
import { HourlyForecastChart } from './components/HourlyForecastChart';
import { AtmosphericMetricsGrid } from './components/AtmosphericMetricsGrid';
import { DailyForecast } from './components/DailyForecast';
import { AirQualityPanel } from './components/AirQualityPanel';
import { ModelComparisonPanel } from './components/ModelComparisonPanel';
import { BulletinModal } from './components/BulletinModal';
import { LocationSearchModal } from './components/LocationSearchModal';
import { MobileBottomNav, type AppTab } from './components/MobileBottomNav';

const AUTO_REFRESH_SECONDS = 300;

interface DeferredInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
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
  const [bulletinOpen, setBulletinOpen] = useState<boolean>(false);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState<boolean>(false);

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
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchFullWeather(loc);
      setBundle(data);
      setLocation({
        ...loc,
        elevation: data.forecast.elevation,
        timezone: data.forecast.timezone,
      });
      setSecondsToRefresh(AUTO_REFRESH_SECONDS);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Error al consultar la telemetría meteorológica.'
      );
    } finally {
      setLoading(false);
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
    };
  }, [loadWeatherForLocation]);

  // Temporizador de auto-refresco cada 5 minutos
  useEffect(() => {
    if (!location) return;
    const id = window.setInterval(() => {
      setSecondsToRefresh((prev) => {
        if (prev <= 1) {
          loadWeatherForLocation(location);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [location, loadWeatherForLocation]);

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
      setNoticeMsg('Permiso GPS no disponible o denegado; usando localización por red/IP.');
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

  const bulletinText = useMemo(() => {
    if (!location || !bundle || !trend || !consensus) return '';
    return generateWeatherBulletin(location, bundle, trend, consensus, alerts, units);
  }, [location, bundle, trend, consensus, alerts, units]);

  const lastUpdatedLabel = useMemo(() => {
    if (!bundle?.fetchedAt) return '—';
    return new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(bundle.fetchedAt));
  }, [bundle?.fetchedAt]);

  return (
    <div className="app-shell">
      <div className="bg-atmosphere" aria-hidden="true" />
      <div className="app-container">
        <TopBar
          currentLocation={location}
          units={units}
          loading={loading}
          lastUpdatedLabel={lastUpdatedLabel}
          secondsToRefresh={secondsToRefresh}
          onOpenLocationModal={() => setSearchModalOpen(true)}
          onDetectGps={handleDetectGps}
          onChangeUnits={setUnits}
          onManualRefresh={() => location && loadWeatherForLocation(location)}
          onOpenBulletin={() => setBulletinOpen(true)}
        />

        {installPrompt && !appInstalled && (
          <div className="notice-banner glass-panel" style={{ borderColor: 'rgba(56, 189, 248, 0.4)', color: '#bae6fd' }}>
            <span>Instala AtmósferaPro en tu teléfono para abrirla en pantalla completa.</span>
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
            <h2>Sincronizando telemetría atmosférica en tiempo real…</h2>
            <p>Consultando modelos globales ECMWF, GFS, ICON, calidad del aire CAMS y radar Doppler RainViewer.</p>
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
                  />
                  <HourlyForecastChart forecast={bundle.forecast} units={units} />
                </>
              )}

              {activeTab === 'radar' && (
                <RadarMap location={location} rainViewer={bundle.rainViewer} expanded />
              )}

              {activeTab === 'sensors' && (
                <>
                  <AtmosphericMetricsGrid
                    forecast={bundle.forecast}
                    trend={trend}
                    units={units}
                  />
                  <AirQualityPanel airQuality={bundle.airQuality} />
                </>
              )}

              {activeTab === 'daily' && (
                <DailyForecast forecast={bundle.forecast} units={units} />
              )}

              {activeTab === 'models' && (
                <>
                  <ModelComparisonPanel consensus={consensus} units={units} />
                  <section className="panel-card glass-panel">
                    <div className="panel-header">
                      <div className="panel-title-wrap">
                        <SlidersHorizontal size={18} className="text-sky" />
                        <div>
                          <h2>Configuración de Estación y Exportación</h2>
                          <p className="panel-subtitle">Unidades operacionales, zonas guardadas y reporte sinóptico</p>
                        </div>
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
                            Aeronáutico (kt)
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
                          <span>Gestionar zonas ({savedLocations.length})</span>
                        </button>

                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            triggerHaptic('medium');
                            setBulletinOpen(true);
                          }}
                        >
                          <FileText size={15} />
                          <span>Boletín Técnico / Compartir</span>
                        </button>

                        {installPrompt && !appInstalled && (
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={handleInstallApp}
                          >
                            <Download size={15} />
                            <span>Instalar App</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </section>
                </>
              )}

              <footer className="app-footer">
                <span>
                  AtmósferaPro · Open-Meteo (ECMWF IFS, NOAA GFS, DWD ICON), CAMS Air Quality y RainViewer Doppler.
                </span>
              </footer>
            </main>
          )
        )}
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        alertCount={alerts.length}
      />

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

      <BulletinModal
        open={bulletinOpen}
        bulletinText={bulletinText}
        locationName={location?.name ?? 'zona'}
        onClose={() => setBulletinOpen(false)}
      />
    </div>
  );
}

export default App;
