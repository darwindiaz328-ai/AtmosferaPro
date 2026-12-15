import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Bell, BellOff, Bookmark, Download, LayoutGrid, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { LocationInfo, UnitSystem, WeatherDataBundle } from './types/weather';
import {
  detectUserLocation,
  fetchFullWeather,
  loadCachedWeather,
  loadLastLocation,
  loadSavedLocations,
  refreshAutoGpsLocation,
  saveLastLocation,
  saveLocationsList,
} from './services/weatherApi';
import {
  computeBarometricTrend,
  computeModelConsensus,
  convertTempValue,
  evaluateLifestyleIndices,
  evaluateMinutelyNowcast,
  evaluateWeatherAlerts,
  formatPressure,
  formatSpeed,
  formatTemp,
  generateExpertDiagnosis,
  getCardinalDirection,
  getTempUnitSymbol,
  getWmoInfo,
} from './utils/meteoPhysics';
import { shareWeatherReport } from './utils/shareWeatherCard';
import {
  clearNativeNotifications,
  getNativeAlertSettings,
  initNativeShell,
  isNativeApp,
  pinNativeWeatherWidget,
  registerAndroidBackButton,
  syncNativeWeatherWidget,
  toggleNativeAlerts,
  triggerHaptic,
  triggerTestNativeAlert,
} from './utils/nativeBridge';
import { TopBar } from './components/TopBar';
import { AlertBanner } from './components/AlertBanner';
import { HeroCurrentWeather } from './components/HeroCurrentWeather';
import { MinutelyRainBanner } from './components/MinutelyRainBanner';
import { HourlyForecastChart } from './components/HourlyForecastChart';
import { LifestyleIndicesCard } from './components/LifestyleIndicesCard';
import { AtmosphericMetricsGrid } from './components/AtmosphericMetricsGrid';
import { MobileBottomNav, type AppTab } from './components/MobileBottomNav';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { RadarMap } from './components/RadarMap';
import { DailyForecast } from './components/DailyForecast';
import { ModelComparisonPanel } from './components/ModelComparisonPanel';
import { LocationSearchModal } from './components/LocationSearchModal';

const AUTO_REFRESH_SECONDS = 600;
const UNITS_STORAGE_KEY = 'meteo_units_v1';
const DISMISSED_ALERTS_KEY = 'meteo_dismissed_alerts_v1';
const DISMISS_TTL_MS = 3 * 60 * 60 * 1000;

function loadDismissedAlerts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DISMISSED_ALERTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [k, exp] of Object.entries(parsed)) {
      if (typeof exp === 'number' && exp > now) {
        cleaned[k] = exp;
      }
    }
    if (Object.keys(cleaned).length !== Object.keys(parsed).length) {
      localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return {};
  }
}

function loadSavedUnits(): UnitSystem {
  try {
    const raw = localStorage.getItem(UNITS_STORAGE_KEY);
    if (raw === 'metric' || raw === 'imperial' || raw === 'aviation') return raw;
  } catch {
    // Ignorar error de almacenamiento
  }
  return 'metric';
}

interface DeferredInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function getAtmosphereClass(bundle: WeatherDataBundle | null): string {
  if (!bundle) return 'atmo-clear-day';
  const { weather_code, is_day, time } = bundle.forecast.current;
  const cat = getWmoInfo(weather_code).category;
  if (cat === 'storm') return 'atmo-storm';
  if (cat === 'rain' || cat === 'drizzle') return 'atmo-rain';
  if (cat === 'fog') return 'atmo-fog';

  // Detectar hora dorada (45 min alrededor de amanecer o atardecer)
  const rise = bundle.forecast.daily.sunrise?.[0];
  const set = bundle.forecast.daily.sunset?.[0];
  const nowMs = new Date(time).getTime();
  if (rise && Math.abs(nowMs - new Date(rise).getTime()) <= 45 * 60 * 1000) {
    return 'atmo-golden';
  }
  if (set && Math.abs(nowMs - new Date(set).getTime()) <= 45 * 60 * 1000) {
    return 'atmo-golden';
  }

  if (cat === 'cloudy') return is_day ? 'atmo-cloudy' : 'atmo-clear-night';
  return is_day ? 'atmo-clear-day' : 'atmo-clear-night';
}

export function App() {
  const [initialSnap] = useState(() => {
    const lastLoc = loadLastLocation();
    const cached = loadCachedWeather(lastLoc);
    return { lastLoc, cached };
  });

  const [location, setLocation] = useState<LocationInfo | null>(() => initialSnap.lastLoc);
  const [savedLocations, setSavedLocations] = useState<LocationInfo[]>(() => loadSavedLocations());
  const [bundle, setBundle] = useState<WeatherDataBundle | null>(() => initialSnap.cached);
  const [units, setUnits] = useState<UnitSystem>(() => loadSavedUnits());
  const [activeTab, setActiveTab] = useState<AppTab>('now');
  const [loading, setLoading] = useState<boolean>(() => !initialSnap.cached);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [secondsToRefresh, setSecondsToRefresh] = useState<number>(AUTO_REFRESH_SECONDS);
  const [searchModalOpen, setSearchModalOpen] = useState<boolean>(false);
  const [sensorDetailOpen, setSensorDetailOpen] = useState<boolean>(false);
  const [closeSensorSignal, setCloseSensorSignal] = useState<number>(0);
  const [nativeAlertsEnabled, setNativeAlertsEnabled] = useState<boolean>(true);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, number>>(() => loadDismissedAlerts());
  const [dismissedCacheBanner, setDismissedCacheBanner] = useState<boolean>(false);
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState<boolean>(false);
  const [pullDistance, setPullDistance] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);
  const lastFetchedMsRef = useRef<number>(0);
  const pullStartYRef = useRef<number | null>(null);
  const lastBackPressMsRef = useRef<number>(0);

  useEffect(() => {
    initNativeShell();
    getNativeAlertSettings().then((s) => {
      if (s) setNativeAlertsEnabled(s.alertsEnabled);
    });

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

  useEffect(() => {
    if (!noticeMsg) return;
    const t = window.setTimeout(() => setNoticeMsg(null), 5000);
    return () => window.clearTimeout(t);
  }, [noticeMsg]);

  useEffect(() => {
    try {
      localStorage.setItem(UNITS_STORAGE_KEY, units);
    } catch {
      // Ignorar error de almacenamiento
    }
  }, [units]);

  // Botón / gesto Atrás nativo de Android
  useEffect(() => {
    return registerAndroidBackButton(() => {
      if (searchModalOpen) {
        setSearchModalOpen(false);
        return true;
      }
      if (sensorDetailOpen) {
        setCloseSensorSignal((n) => n + 1);
        return true;
      }
      if (activeTab !== 'now') {
        triggerHaptic('light');
        setActiveTab('now');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }
      const now = Date.now();
      if (now - lastBackPressMsRef.current < 2000) {
        return false;
      }
      lastBackPressMsRef.current = now;
      setNoticeMsg('Pulsa Atrás otra vez para salir de AtmósferaPro.');
      return true;
    });
  }, [searchModalOpen, sensorDetailOpen, activeTab]);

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
      setDismissedCacheBanner(false);
      const resolvedLoc: LocationInfo = {
        ...loc,
        elevation: data.forecast.elevation,
        timezone: data.forecast.timezone,
      };
      setLocation(resolvedLoc);
      saveLastLocation(resolvedLoc);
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

  // Carga inicial ultra-rápida (Stale-While-Revalidate): abre al instante con caché y sincroniza en silencio
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (initialSnap.lastLoc) {
          // 1. Refresca de inmediato la última zona conocida sin esperar al GPS
          await loadWeatherForLocation(initialSnap.lastLoc);
          if (!active) return;
          // 2. En segundo plano revisa si el GPS pasivo se movió >= 2 km
          const movedLoc = await refreshAutoGpsLocation(initialSnap.lastLoc);
          if (!active) return;
          if (
            movedLoc.latitude !== initialSnap.lastLoc.latitude ||
            movedLoc.longitude !== initialSnap.lastLoc.longitude
          ) {
            await loadWeatherForLocation(movedLoc);
          }
          return;
        }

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
  }, [initialSnap.lastLoc, loadWeatherForLocation]);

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

  const visibleAlerts = useMemo(() => {
    if (!location || alerts.length === 0) return alerts;
    const now = Date.now();
    return alerts.filter((a) => {
      const exp = dismissedAlerts[`${location.name}:${a.id}`];
      return !exp || exp <= now;
    });
  }, [alerts, location, dismissedAlerts]);

  const handleDismissAlert = useCallback(
    (alertId: string) => {
      if (!location) return;
      const now = Date.now();
      setDismissedAlerts((prev) => {
        const next: Record<string, number> = {};
        for (const [k, exp] of Object.entries(prev)) {
          if (exp > now) next[k] = exp;
        }
        next[`${location.name}:${alertId}`] = now + DISMISS_TTL_MS;
        try {
          localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(next));
        } catch {
          // Ignorar error de almacenamiento
        }
        return next;
      });
      clearNativeNotifications();
    },
    [location]
  );

  const diagnosis = useMemo(() => {
    if (!bundle || !trend || !consensus) return '';
    return generateExpertDiagnosis(bundle, trend, consensus, alerts);
  }, [bundle, trend, consensus, alerts]);

  const minutelyNowcast = useMemo(() => {
    if (!bundle) return null;
    return evaluateMinutelyNowcast(
      bundle.forecast.minutely_15,
      bundle.forecast.current.time,
      bundle.forecast.current.precipitation
    );
  }, [bundle]);

  const lifestyleIndices = useMemo(() => {
    if (!bundle) return [];
    return evaluateLifestyleIndices(bundle);
  }, [bundle]);

  const activeFavoriteIndex = useMemo(() => {
    if (!location || savedLocations.length < 2) return -1;
    return savedLocations.findIndex(
      (s) =>
        Math.abs(s.latitude - location.latitude) < 0.02 &&
        Math.abs(s.longitude - location.longitude) < 0.02
    );
  }, [location, savedLocations]);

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
    const tMinC = daily.temperature_2m_min[0] ?? current.temperature_2m - 4;
    const tMaxC = daily.temperature_2m_max[0] ?? current.temperature_2m + 4;
    const tempProgress = Math.round(
      Math.max(5, Math.min(95, ((current.temperature_2m - tMinC) / Math.max(1, tMaxC - tMinC)) * 100))
    );
    const windCard = getCardinalDirection(current.wind_direction_10m);
    const widgetCondition =
      minutelyNowcast?.hasRain && minutelyNowcast.widgetAlert
        ? minutelyNowcast.widgetAlert
        : wmo.label;
    syncNativeWeatherWidget({
      city: location.name,
      temp: convertTempValue(current.temperature_2m, units).toFixed(1),
      unit: getTempUnitSymbol(units),
      condition: widgetCondition,
      feelsLike: `Sensación ${formatTemp(current.apparent_temperature, units, 1)}`,
      maxTemp: `↑ Máx ${formatTemp(tMaxC, units, 0)}`,
      minTemp: `↓ Mín ${formatTemp(tMinC, units, 0)}`,
      minShort: `${Math.round(convertTempValue(tMinC, units))}° Mín`,
      maxShort: `${Math.round(convertTempValue(tMaxC, units))}° Máx`,
      tempProgress,
      humidity: `${Math.round(current.relative_humidity_2m)}%`,
      clouds: `Nubes ${Math.round(current.cloud_cover)}%`,
      windSpeed: formatSpeed(current.wind_speed_10m, units),
      windDir: `VIENTO ${windCard}`,
      windCardinal: windCard,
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
  }, [location, bundle, trend, consensus, units, lastUpdatedLabel, minutelyNowcast]);

  const handleShareCurrentWeather = async () => {
    if (!location || !bundle || !trend || !consensus) return;
    const msg = await shareWeatherReport({
      location,
      bundle,
      trend,
      consensus,
      units,
      lastUpdatedLabel,
    });
    setNoticeMsg(msg);
  };

  const handlePinWidget = async () => {
    const res = await pinNativeWeatherWidget();
    setNoticeMsg(res.message);
  };

  const handleToggleNativeAlerts = async () => {
    triggerHaptic('medium');
    const next = !nativeAlertsEnabled;
    const res = await toggleNativeAlerts(next);
    if (!res.ok) {
      setNoticeMsg('Las notificaciones nativas se activan al instalar la versión APK v2.0.');
      return;
    }
    setNativeAlertsEnabled(res.alertsEnabled);
    if (res.alertsEnabled) {
      setNoticeMsg('Alertas nativas de lluvia, tormenta y viento activadas.');
    } else if (next && !res.notificationsGranted) {
      setNoticeMsg('Permiso de notificaciones denegado. Habilítalo en Ajustes → Aplicaciones → AtmósferaPro.');
    } else {
      setNoticeMsg('Alertas nativas en segundo plano desactivadas.');
    }
  };

  const handleSendTestAlert = async () => {
    triggerHaptic('light');
    const sent = await triggerTestNativeAlert();
    setNoticeMsg(
      sent
        ? 'Notificación de prueba enviada al panel del teléfono.'
        : 'No se pudo enviar la prueba. Verifica el permiso de notificaciones en Android.'
    );
  };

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
                  <AlertBanner
                    alerts={visibleAlerts}
                    fromCache={Boolean(bundle.fromCache) && !dismissedCacheBanner}
                    onDismissAlert={handleDismissAlert}
                    onDismissCache={() => setDismissedCacheBanner(true)}
                  />
                  <HeroCurrentWeather
                    location={location}
                    bundle={bundle}
                    trend={trend}
                    consensus={consensus}
                    diagnosis={diagnosis}
                    units={units}
                    lastUpdatedLabel={lastUpdatedLabel}
                    favoritesCount={savedLocations.length}
                    activeFavoriteIndex={activeFavoriteIndex}
                    onCycleFavorite={handleCycleFavorite}
                    onShareWeather={handleShareCurrentWeather}
                    onJumpToModels={() => {
                      triggerHaptic('light');
                      handleChangeTab('models');
                    }}
                    onPinWidget={handlePinWidget}
                  />
                  {minutelyNowcast && <MinutelyRainBanner nowcast={minutelyNowcast} />}
                  <HourlyForecastChart forecast={bundle.forecast} units={units} />
                  <LifestyleIndicesCard items={lifestyleIndices} />
                </>
              )}

              {activeTab === 'radar' && (
                <ModuleErrorBoundary moduleName="Radar">
                  <RadarMap location={location} rainViewer={bundle.rainViewer} expanded />
                </ModuleErrorBoundary>
              )}

              {activeTab === 'sensors' && (
                <ModuleErrorBoundary moduleName="Sensores">
                  <AtmosphericMetricsGrid
                    forecast={bundle.forecast}
                    airQuality={bundle.airQuality}
                    trend={trend}
                    units={units}
                    onDetailOpenChange={setSensorDetailOpen}
                    closeDetailSignal={closeSensorSignal}
                  />
                </ModuleErrorBoundary>
              )}

              {activeTab === 'daily' && (
                <ModuleErrorBoundary moduleName="10 Días">
                  <DailyForecast forecast={bundle.forecast} units={units} />
                </ModuleErrorBoundary>
              )}

              {activeTab === 'models' && (
                <>
                  <ModuleErrorBoundary moduleName="Modelos">
                    <ModelComparisonPanel consensus={consensus} units={units} />
                  </ModuleErrorBoundary>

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

                        {isNativeApp() && (
                          <>
                            <button
                              type="button"
                              className={nativeAlertsEnabled ? 'btn-primary' : 'btn-ghost'}
                              onClick={handleToggleNativeAlerts}
                            >
                              {nativeAlertsEnabled ? <Bell size={15} /> : <BellOff size={15} />}
                              <span>{nativeAlertsEnabled ? 'Alertas nativas: ON' : 'Alertas nativas: OFF'}</span>
                            </button>

                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={handleSendTestAlert}
                            >
                              <Bell size={15} />
                              <span>Probar alerta</span>
                            </button>
                          </>
                        )}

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
                      AtmósferaPro v2.2.0 · Nowcast 15m + Índices + Widgets 4x2 y 4x1 · OTA activa.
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
        alertCount={visibleAlerts.length}
      />

      {searchModalOpen && (
        <LocationSearchModal
          open={searchModalOpen}
          currentLocation={location}
          savedLocations={savedLocations}
          units={units}
          onClose={() => setSearchModalOpen(false)}
          onSelectLocation={(loc) => {
            setNoticeMsg(null);
            loadWeatherForLocation(loc);
          }}
          onDetectGps={handleDetectGps}
          onToggleSaveLocation={handleToggleSaveLocation}
          onRemoveSavedLocation={handleRemoveSavedLocation}
        />
      )}
    </div>
  );
}

export default App;
