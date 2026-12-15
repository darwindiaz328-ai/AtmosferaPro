import type {
  BarometricTrend,
  LocationInfo,
  ModelConsensus,
  UnitSystem,
  WeatherDataBundle,
} from '../types/weather';
import {
  convertTempValue,
  formatPressure,
  formatSpeed,
  formatTemp,
  getCardinalDirection,
  getTempUnitSymbol,
  getWmoInfo,
} from './meteoPhysics';
import { isNativeApp, shareNativeText } from './nativeBridge';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function shareWeatherReport(params: {
  location: LocationInfo;
  bundle: WeatherDataBundle;
  trend: BarometricTrend;
  consensus: ModelConsensus;
  units: UnitSystem;
  lastUpdatedLabel: string;
}): Promise<string> {
  const { location, bundle, trend, consensus, units, lastUpdatedLabel } = params;
  const { current, daily } = bundle.forecast;
  const wmo = getWmoInfo(current.weather_code);
  const tMin = daily.temperature_2m_min[0] ?? current.temperature_2m - 4;
  const tMax = daily.temperature_2m_max[0] ?? current.temperature_2m + 4;
  const windCard = getCardinalDirection(current.wind_direction_10m);
  const tempMain = `${convertTempValue(current.temperature_2m, units).toFixed(1)} ${getTempUnitSymbol(units)}`;

  const summaryText =
    `AtmósferaPro · ${location.name} (${location.country})\n` +
    `${tempMain} · ${wmo.label} (Sensación ${formatTemp(current.apparent_temperature, units, 1)})\n` +
    `Rango hoy: ${formatTemp(tMin, units, 0)} / ${formatTemp(tMax, units, 0)}\n` +
    `Humedad: ${Math.round(current.relative_humidity_2m)}% · Viento ${windCard}: ${formatSpeed(current.wind_speed_10m, units)} · Presión: ${formatPressure(current.pressure_msl, units)} (${trend.delta3h >= 0 ? '+' : ''}${trend.delta3h.toFixed(1)} hPa)\n` +
    `Confianza multi-modelo: ${consensus.confidenceScore}% · Lectura ${lastUpdatedLabel}`;

  // Intentar generar postal PNG en Canvas si el navegador soporta compartición de archivos
  try {
    if (typeof document !== 'undefined' && !isNativeApp() && typeof navigator !== 'undefined' && navigator.canShare) {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 520;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const bg = ctx.createLinearGradient(0, 0, 720, 520);
        bg.addColorStop(0, '#132a3c');
        bg.addColorStop(0.55, '#0f2233');
        bg.addColorStop(1, '#091522');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 720, 520);

        drawRoundedRect(ctx, 28, 28, 664, 464, 34);
        ctx.fillStyle = 'rgba(22, 42, 64, 0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(location.name, 64, 92);

        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(`● EN VIVO · Confianza ${consensus.confidenceScore}%`, 64, 124);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 96px monospace';
        ctx.fillText(tempMain, 64, 232);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(`${wmo.label} · Sensación ${formatTemp(current.apparent_temperature, units, 1)}`, 64, 276);

        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 21px monospace';
        ctx.fillText(
          `Mín ${formatTemp(tMin, units, 0)}  ───●───  Máx ${formatTemp(tMax, units, 0)}`,
          64,
          316
        );

        const kpis = [
          { lbl: 'HUMEDAD', val: `${Math.round(current.relative_humidity_2m)}%`, sub: `Nubes ${Math.round(current.cloud_cover)}%` },
          { lbl: `VIENTO ${windCard}`, val: formatSpeed(current.wind_speed_10m, units), sub: `Racha ${formatSpeed(current.wind_gusts_10m, units)}` },
          { lbl: 'PRESIÓN', val: formatPressure(current.pressure_msl, units), sub: `${trend.delta3h >= 0 ? '▲ +' : '▼ '}${trend.delta3h.toFixed(1)} hPa` },
        ];

        kpis.forEach((k, i) => {
          const kx = 64 + i * 204;
          drawRoundedRect(ctx, kx, 350, 188, 108, 20);
          ctx.fillStyle = 'rgba(11, 24, 40, 0.72)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#7dd3fc';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText(k.lbl, kx + 16, 378);

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 24px monospace';
          ctx.fillText(k.val, kx + 16, 412);

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '15px sans-serif';
          ctx.fillText(k.sub, kx + 16, 439);
        });

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const file = new File([blob], `AtmosferaPro-${location.name}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Clima en ${location.name} · AtmósferaPro`,
              text: summaryText,
              files: [file],
            });
            return 'Postal meteorológica compartida.';
          }
        }
      }
    }
  } catch {
    // Continuar al fallback de compartición nativa
  }

  const shared = await shareNativeText(`Clima en ${location.name} · AtmósferaPro`, summaryText);
  if (shared) {
    return 'Reporte meteorológico listo para compartir.';
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(summaryText);
      return 'Reporte meteorológico copiado al portapapeles.';
    }
  } catch {
    // Ignorar
  }
  return 'No se pudo abrir el menú de compartir.';
}
