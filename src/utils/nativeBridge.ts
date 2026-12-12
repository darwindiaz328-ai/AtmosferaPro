import { App as CapApp } from '@capacitor/app';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface WidgetSyncPayload {
  city: string;
  temp: string;
  unit: string;
  condition: string;
  feelsLike: string;
  maxTemp: string;
  minTemp: string;
  minShort: string;
  maxShort: string;
  tempProgress: number;
  humidity: string;
  clouds: string;
  windSpeed: string;
  windDir: string;
  windCardinal: string;
  windGust: string;
  pressure: string;
  pressureTrend: string;
  confidence: string;
  iconKey: string;
  isDay: number;
  latitude: number;
  longitude: number;
  autoLocation: boolean;
  unitSystem: 'metric' | 'imperial' | 'aviation';
  updatedAt: string;
}

export interface NativeAlertSettings {
  alertsEnabled: boolean;
  notificationsGranted: boolean;
  workManagerActive: boolean;
}

interface WeatherWidgetPluginBridge {
  updateWidgetData(payload: WidgetSyncPayload): Promise<{ ok: boolean }>;
  getCachedWeather(): Promise<Partial<WidgetSyncPayload>>;
  getNativeSettings(): Promise<NativeAlertSettings>;
  setAlertsEnabled(opts: { enabled: boolean }): Promise<{ alertsEnabled: boolean; notificationsGranted: boolean }>;
  sendTestAlert(): Promise<{ sent: boolean }>;
  clearNotifications(): Promise<{ cleared: boolean }>;
  pinWidget(): Promise<{ supported: boolean; requested: boolean }>;
}

const WeatherWidget = registerPlugin<WeatherWidgetPluginBridge>('WeatherWidget');

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function initNativeShell(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#060d1a' });
  } catch {
    // Ignorar en entornos sin StatusBar
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignorar si ya fue ocultada
  }
}

export async function triggerHaptic(style: 'light' | 'medium' = 'light'): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({
      style: style === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {
    // Ignorar si el dispositivo no soporta vibración
  }
}

export interface GpsReadOptions {
  highAccuracy?: boolean;
  maximumAgeMs?: number;
  timeoutMs?: number;
}

export async function getNativeGpsCoordinates(
  options: GpsReadOptions = {}
): Promise<{ latitude: number; longitude: number }> {
  const highAccuracy = options.highAccuracy ?? true;
  const maximumAgeMs = options.maximumAgeMs ?? 120000;
  const timeoutMs = options.timeoutMs ?? 8000;

  if (isNativeApp()) {
    const perms = await Geolocation.checkPermissions();
    if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
      const req = await Geolocation.requestPermissions();
      if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
        throw new Error('Permiso de ubicación denegado en el teléfono.');
      }
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: highAccuracy,
      timeout: timeoutMs,
      maximumAge: maximumAgeMs,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  }

  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocalización no soportada en este navegador.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => reject(err),
      {
        enableHighAccuracy: highAccuracy,
        timeout: timeoutMs,
        maximumAge: maximumAgeMs,
      }
    );
  });
}

export async function shareNativeText(title: string, text: string): Promise<boolean> {
  if (isNativeApp()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: title,
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return true;
    } catch {
      return false;
    }
  }

  return false;
}

export async function syncNativeWeatherWidget(payload: WidgetSyncPayload): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await WeatherWidget.updateWidgetData(payload);
  } catch {
    // Silencioso si el plugin aún no está compilado en un APK previo
  }
}

export async function getNativeAlertSettings(): Promise<NativeAlertSettings | null> {
  if (!isNativeApp()) return null;
  try {
    return await WeatherWidget.getNativeSettings();
  } catch {
    return null;
  }
}

export async function toggleNativeAlerts(
  enabled: boolean
): Promise<{ ok: boolean; alertsEnabled: boolean; notificationsGranted: boolean }> {
  if (!isNativeApp()) {
    return { ok: false, alertsEnabled: false, notificationsGranted: false };
  }
  try {
    const res = await WeatherWidget.setAlertsEnabled({ enabled });
    return { ok: true, ...res };
  } catch {
    return { ok: false, alertsEnabled: false, notificationsGranted: false };
  }
}

export async function triggerTestNativeAlert(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const res = await WeatherWidget.sendTestAlert();
    return Boolean(res?.sent);
  } catch {
    return false;
  }
}

export async function clearNativeNotifications(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await WeatherWidget.clearNotifications();
  } catch {
    // Silencioso en versiones previas de APK sin este método
  }
}

export function registerAndroidBackButton(onBack: () => boolean): () => void {
  if (!isNativeApp()) return () => {};
  let handle: PluginListenerHandle | null = null;
  let removed = false;

  CapApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      CapApp.exitApp();
    }
  })
    .then((listener) => {
      if (removed) {
        listener.remove();
      } else {
        handle = listener;
      }
    })
    .catch(() => {
      // Ignorar si el plugin App no está disponible en versión previa de APK
    });

  return () => {
    removed = true;
    handle?.remove();
  };
}

export async function pinNativeWeatherWidget(): Promise<{ ok: boolean; message: string }> {
  if (!isNativeApp()) {
    return {
      ok: false,
      message: 'El widget de pantalla de inicio es nativo de Android y se activa al instalar el APK v2.0 en tu teléfono.',
    };
  }
  try {
    const res = await WeatherWidget.pinWidget();
    if (res.supported && res.requested) {
      return {
        ok: true,
        message: 'Solicitud enviada a tu pantalla de inicio. Confirma para fijar el widget de AtmósferaPro.',
      };
    }
    return {
      ok: false,
      message: 'Tu launcher requiere añadirlo manualmente: mantén pulsada tu pantalla de inicio → Widgets → AtmósferaPro.',
    };
  } catch {
    return {
      ok: false,
      message: 'Para usar el widget nativo, instala la nueva compilación AtmosferaPro-v2.0 (o mantén pulsada tu pantalla de inicio → Widgets).',
    };
  }
}
