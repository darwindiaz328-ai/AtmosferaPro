import type {
  BarometricTrend,
  ForecastMinutely15,
  LifestyleIndexItem,
  LocationInfo,
  MinutelyNowcastInfo,
  ModelConsensus,
  ModelSummary,
  MoonPhaseInfo,
  MultiModelResponse,
  UnitSystem,
  WeatherAlert,
  WeatherDataBundle,
  WmoCodeInfo,
} from '../types/weather';

const BASE_WMO_TABLE: Record<number, Omit<WmoCodeInfo, 'code'>> = {
  0: {
    label: 'Cielo despejado',
    shortLabel: 'Despejado',
    category: 'clear',
    iconKey: 'sun',
    advice: 'Excelente visibilidad y radiación directa. Considere protección UV si es de día.',
  },
  1: {
    label: 'Mayormente despejado',
    shortLabel: 'Poco nuboso',
    category: 'clear',
    iconKey: 'sun',
    advice: 'Nubosidad residual escasa, condiciones atmosféricas estables.',
  },
  2: {
    label: 'Parcialmente nublado',
    shortLabel: 'Parc. nublado',
    category: 'cloudy',
    iconKey: 'partly-cloudy',
    advice: 'Alternancia de claros y nubes bajas o medias sin precipitación significativa.',
  },
  3: {
    label: 'Cielo cubierto',
    shortLabel: 'Cubierto',
    category: 'cloudy',
    iconKey: 'cloud',
    advice: 'Cobertura nubosa densa; radiación solar atenuada.',
  },
  45: {
    label: 'Niebla',
    shortLabel: 'Niebla',
    category: 'fog',
    iconKey: 'fog',
    advice: 'Reducción severa de visibilidad horizontal. Extreme precaución al conducir.',
  },
  48: {
    label: 'Niebla con escarcha',
    shortLabel: 'Niebla engelante',
    category: 'fog',
    iconKey: 'fog',
    advice: 'Visibilidad muy reducida con posible depósito de hielo sobre superficies.',
  },
  51: {
    label: 'Llovizna ligera',
    shortLabel: 'Llovizna débil',
    category: 'drizzle',
    iconKey: 'drizzle',
    advice: 'Precipitación fina continua de baja intensidad; pavimento húmedo.',
  },
  53: {
    label: 'Llovizna moderada',
    shortLabel: 'Llovizna',
    category: 'drizzle',
    iconKey: 'drizzle',
    advice: 'Llovizna persistente; visibilidad ligeramente reducida.',
  },
  55: {
    label: 'Llovizna densa',
    shortLabel: 'Llovizna intensa',
    category: 'drizzle',
    iconKey: 'drizzle',
    advice: 'Llovizna espesa por nubosidad baja estratiforme.',
  },
  56: {
    label: 'Llovizna helada ligera',
    shortLabel: 'Llovizna helada',
    category: 'drizzle',
    iconKey: 'snow',
    advice: 'Riesgo de pavimento resbaladizo por congelación al contacto.',
  },
  57: {
    label: 'Llovizna helada densa',
    shortLabel: 'Llovizna helada',
    category: 'drizzle',
    iconKey: 'snow',
    advice: 'Riesgo alto de hielo negro en calzadas y cables.',
  },
  61: {
    label: 'Lluvia ligera',
    shortLabel: 'Lluvia débil',
    category: 'rain',
    iconKey: 'rain',
    advice: 'Precipitación estratiforme débil; lleve impermeable o paraguas.',
  },
  63: {
    label: 'Lluvia moderada',
    shortLabel: 'Lluvia moderada',
    category: 'rain',
    iconKey: 'rain',
    advice: 'Lluvia constante; aumente la distancia de frenado en carretera.',
  },
  65: {
    label: 'Lluvia fuerte',
    shortLabel: 'Lluvia fuerte',
    category: 'rain',
    iconKey: 'rain',
    advice: 'Posibles encharcamientos urbanos y reducción notable de visibilidad.',
  },
  66: {
    label: 'Lluvia engelante ligera',
    shortLabel: 'Lluvia helada',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Peligro de acumulación de hielo transparente sobre superficies.',
  },
  67: {
    label: 'Lluvia engelante fuerte',
    shortLabel: 'Lluvia helada',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Condición peligrosa para transporte y tendidos eléctricos por hielo.',
  },
  71: {
    label: 'Nevada ligera',
    shortLabel: 'Nieve débil',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Precipitación sólida débil; precaución en zonas elevadas.',
  },
  73: {
    label: 'Nevada moderada',
    shortLabel: 'Nieve moderada',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Acumulación progresiva de nieve y visibilidad reducida.',
  },
  75: {
    label: 'Nevada intensa',
    shortLabel: 'Nieve fuerte',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Riesgo de bloqueo vial y baja visibilidad por nevada copiosa.',
  },
  77: {
    label: 'Granos de nieve',
    shortLabel: 'Cinarra',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Precipitación invernal granular de baja tasa de acumulación.',
  },
  80: {
    label: 'Chubascos ligeros',
    shortLabel: 'Chubasco débil',
    category: 'rain',
    iconKey: 'rain',
    advice: 'Precipitación convectiva intermitente de corta duración.',
  },
  81: {
    label: 'Chubascos moderados',
    shortLabel: 'Chubascos',
    category: 'rain',
    iconKey: 'rain',
    advice: 'Chaparrones intermitentes con posibles ráfagas locales.',
  },
  82: {
    label: 'Chubascos violentos',
    shortLabel: 'Chubasco fuerte',
    category: 'rain',
    iconKey: 'storm',
    advice: 'Lluvia convectiva intensa en poco tiempo; riesgo de anegamientos.',
  },
  85: {
    label: 'Chubascos de nieve ligeros',
    shortLabel: 'Nieve intermitente',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Nevadas breves con intervalos de claridad.',
  },
  86: {
    label: 'Chubascos de nieve intensos',
    shortLabel: 'Nieve fuerte',
    category: 'snow',
    iconKey: 'snow',
    advice: 'Reducción brusca de visibilidad durante los chubascos.',
  },
  95: {
    label: 'Tormenta eléctrica',
    shortLabel: 'Tormenta',
    category: 'storm',
    iconKey: 'storm',
    advice: 'Actividad eléctrica y rachas de viento. Evite espacios abiertos.',
  },
  96: {
    label: 'Tormenta con granizo ligero',
    shortLabel: 'Tormenta/Granizo',
    category: 'storm',
    iconKey: 'storm',
    advice: 'Convección severa con caída de granizo; resguarde vehículos y personas.',
  },
  99: {
    label: 'Tormenta severa con granizo fuerte',
    shortLabel: 'Tormenta severa',
    category: 'storm',
    iconKey: 'storm',
    advice: 'Alerta de tormenta intensa con granizo peligroso y rachas fuertes.',
  },
};

export const WMO_CODES: Record<number, WmoCodeInfo> = Object.fromEntries(
  Array.from({ length: 100 }, (_, code) => {
    if (BASE_WMO_TABLE[code]) {
      return [code, { code, ...BASE_WMO_TABLE[code] }];
    }
    let fallback: Omit<WmoCodeInfo, 'code'>;
    if (code <= 19) {
      fallback = {
        label: 'Fenómeno atmosférico en observación',
        shortLabel: 'Estable',
        category: 'cloudy',
        iconKey: 'partly-cloudy',
        advice: 'Sin precipitación activa en la estación.',
      };
    } else if (code <= 29) {
      fallback = {
        label: 'Precipitación reciente en la última hora',
        shortLabel: 'Reciente',
        category: 'rain',
        iconKey: 'drizzle',
        advice: 'Superficies aún húmedas por precipitación reciente.',
      };
    } else if (code <= 39) {
      fallback = {
        label: 'Polvo o ventisca en superficie',
        shortLabel: 'Polvo/Viento',
        category: 'fog',
        iconKey: 'fog',
        advice: 'Partículas en suspensión que pueden reducir la visibilidad.',
      };
    } else if (code <= 49) {
      fallback = BASE_WMO_TABLE[45];
    } else if (code <= 59) {
      fallback = BASE_WMO_TABLE[53];
    } else if (code <= 69) {
      fallback = BASE_WMO_TABLE[63];
    } else if (code <= 79) {
      fallback = BASE_WMO_TABLE[73];
    } else if (code <= 89) {
      fallback = BASE_WMO_TABLE[81];
    } else {
      fallback = BASE_WMO_TABLE[95];
    }
    return [code, { code, ...fallback }];
  })
);

export function getWmoInfo(code: number | null | undefined): WmoCodeInfo {
  if (code == null || Number.isNaN(code)) return WMO_CODES[0];
  const rounded = Math.max(0, Math.min(99, Math.round(code)));
  return WMO_CODES[rounded] ?? WMO_CODES[0];
}

export interface BeaufortInfo {
  force: number;
  name: string;
  effect: string;
}

export function getBeaufortScale(speedKmh: number): BeaufortInfo {
  if (speedKmh < 1) return { force: 0, name: 'Calma', effect: 'El humo asciende verticalmente.' };
  if (speedKmh <= 5) return { force: 1, name: 'Ventolina', effect: 'El humo indica la dirección del viento.' };
  if (speedKmh <= 11) return { force: 2, name: 'Brisa muy débil', effect: 'Se siente en el rostro; susurran las hojas.' };
  if (speedKmh <= 19) return { force: 3, name: 'Brisa ligera', effect: 'Hojas y ramitas en movimiento constante.' };
  if (speedKmh <= 28) return { force: 4, name: 'Brisa moderada', effect: 'Levanta polvo y mueve ramas pequeñas.' };
  if (speedKmh <= 38) return { force: 5, name: 'Brisa fresca', effect: 'Árboles pequeños con hojas se balancean.' };
  if (speedKmh <= 49) return { force: 6, name: 'Brisa fuerte', effect: 'Se mueven ramas grandes; silban los cables.' };
  if (speedKmh <= 61) return { force: 7, name: 'Viento fuerte', effect: 'Árboles enteros se agitan; cuesta caminar contra el viento.' };
  if (speedKmh <= 74) return { force: 8, name: 'Temporal', effect: 'Se quiebran ramas finas; avance difícil a pie.' };
  if (speedKmh <= 88) return { force: 9, name: 'Temporal fuerte', effect: 'Posibles daños menores en tejados y mobiliario.' };
  if (speedKmh <= 102) return { force: 10, name: 'Temporal duro', effect: 'Árboles arrancados y daños estructurales leves.' };
  if (speedKmh <= 117) return { force: 11, name: 'Borrasca', effect: 'Daños generalizados en vegetación y estructuras.' };
  return { force: 12, name: 'Huracán', effect: 'Viento destructivo extremo.' };
}

const COMPASS_16 = [
  'N', 'NNE', 'NE', 'ENE',
  'E', 'ESE', 'SE', 'SSE',
  'S', 'SSO', 'SO', 'OSO',
  'O', 'ONO', 'NO', 'NNO',
];

export function getCardinalDirection(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return COMPASS_16[idx];
}

export function findCurrentHourIndex(hourlyTimes: string[], currentTime: string): number {
  if (!hourlyTimes.length) return 0;
  const targetPrefix = currentTime.slice(0, 13);
  const exactHourIdx = hourlyTimes.findIndex((t) => t.startsWith(targetPrefix));
  if (exactHourIdx >= 0) return exactHourIdx;

  const targetMs = new Date(currentTime).getTime();
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < hourlyTimes.length; i++) {
    const diff = Math.abs(new Date(hourlyTimes[i]).getTime() - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function computeBarometricTrend(
  hourlyTimes: string[],
  hourlyPressure: number[],
  currentTime: string
): BarometricTrend {
  if (!hourlyTimes.length || !hourlyPressure.length) {
    return {
      delta3h: 0,
      label: 'Sin datos',
      interpretation: 'Presión atmosférica sin serie histórica suficiente.',
      trend: 'steady',
    };
  }

  const idx = findCurrentHourIndex(hourlyTimes, currentTime);
  const prevIdx = Math.max(0, idx - 3);
  const currentP = hourlyPressure[idx] ?? hourlyPressure[0];
  const pastP = hourlyPressure[prevIdx] ?? currentP;
  const delta3h = Number((currentP - pastP).toFixed(1));

  if (delta3h <= -2.5) {
    return {
      delta3h,
      label: 'Descenso rápido',
      interpretation: 'Caída barométrica marcada: aproximación de frente activo, vaguada o inestabilidad.',
      trend: 'falling-fast',
    };
  }
  if (delta3h <= -0.8) {
    return {
      delta3h,
      label: 'En descenso',
      interpretation: 'Presión bajando gradualmente; posible aumento de nubosidad o viento.',
      trend: 'falling',
    };
  }
  if (delta3h >= 2.5) {
    return {
      delta3h,
      label: 'Ascenso rápido',
      interpretation: 'Subida rápida tras paso frontal; estabilización atmosférica pero posibles rachas.',
      trend: 'rising-fast',
    };
  }
  if (delta3h >= 0.8) {
    return {
      delta3h,
      label: 'En ascenso',
      interpretation: 'Aumento gradual de presión; tendencia hacia mayor estabilidad.',
      trend: 'rising',
    };
  }
  return {
    delta3h,
    label: 'Estable',
    interpretation: 'Campo bárico estacionario sin cambios sinópticos bruscos a corto plazo.',
    trend: 'steady',
  };
}

export function evaluateDewPointComfort(dewPointC: number): {
  level: string;
  color: string;
  description: string;
} {
  if (dewPointC < 10) {
    return {
      level: 'Seco',
      color: '#38bdf8',
      description: 'Aire muy seco y fresco; evaporación rápida.',
    };
  }
  if (dewPointC <= 15.5) {
    return {
      level: 'Confortable',
      color: '#22c55e',
      description: 'Contenido de vapor de agua ideal para el bienestar térmico.',
    };
  }
  if (dewPointC <= 18.5) {
    return {
      level: 'Ligeramente húmedo',
      color: '#eab308',
      description: 'Humedad perceptible durante actividad física moderada.',
    };
  }
  if (dewPointC <= 21.5) {
    return {
      level: 'Bochornoso',
      color: '#f97316',
      description: 'Sensación pegajosa; menor eficiencia de enfriamiento corporal.',
    };
  }
  return {
    level: 'Opresivo',
    color: '#ef4444',
    description: 'Carga de humedad tropical elevada; alto estrés térmico si hay calor.',
  };
}

export function evaluateCape(cape: number): {
  level: string;
  color: string;
  description: string;
} {
  if (cape < 300) {
    return {
      level: 'Estable',
      color: '#22c55e',
      description: 'Energía convectiva baja; improbable desarrollo de tormentas profundas.',
    };
  }
  if (cape < 1000) {
    return {
      level: 'Inestabilidad débil',
      color: '#38bdf8',
      description: 'Permite nubosidad de evolución diurna y chubascos aislados.',
    };
  }
  if (cape < 2500) {
    return {
      level: 'Inestabilidad moderada',
      color: '#f59e0b',
      description: 'Potencial energético favorable para tormentas organizadas si hay disparo.',
    };
  }
  return {
    level: 'Inestabilidad severa',
    color: '#ef4444',
    description: 'Alta energía potencial convectiva; riesgo de tormentas intensas, granizo o microrráfagas.',
  };
}

export function evaluateUvIndex(uv: number): {
  level: string;
  color: string;
  advice: string;
} {
  if (uv < 3) {
    return { level: 'Bajo', color: '#22c55e', advice: 'No requiere protección especial.' };
  }
  if (uv < 6) {
    return { level: 'Moderado', color: '#eab308', advice: 'Use gafas de sol y protector FPS 30+ en horas centrales.' };
  }
  if (uv < 8) {
    return { level: 'Alto', color: '#f97316', advice: 'Busque sombra entre 11:00 y 16:00; protector solar obligatorio.' };
  }
  if (uv < 11) {
    return { level: 'Muy alto', color: '#ef4444', advice: 'Evite exposición directa prolongada; ropa de manga larga y sombrero.' };
  }
  return { level: 'Extremo', color: '#c084fc', advice: 'Daño solar en pocos minutos; evite el sol directo al mediodía.' };
}

export function evaluateAqi(usAqi: number | null): {
  level: string;
  color: string;
  advice: string;
} {
  if (usAqi == null) {
    return { level: 'Sin dato', color: '#94a3b8', advice: 'Estación de calidad del aire no disponible.' };
  }
  if (usAqi <= 50) {
    return { level: 'Buena', color: '#22c55e', advice: 'Calidad del aire satisfactoria; sin riesgo para actividades al aire libre.' };
  }
  if (usAqi <= 100) {
    return { level: 'Moderada', color: '#eab308', advice: 'Aceptable; personas muy sensibles deben limitar esfuerzo intenso prolongado.' };
  }
  if (usAqi <= 150) {
    return { level: 'Dañina (Sensibles)', color: '#f97316', advice: 'Niños, adultos mayores y personas con asma deben reducir exposición exterior.' };
  }
  if (usAqi <= 200) {
    return { level: 'Dañina', color: '#ef4444', advice: 'Reduzca actividad física intensa al aire libre.' };
  }
  if (usAqi <= 300) {
    return { level: 'Muy dañina', color: '#a855f7', advice: 'Alerta sanitaria: evite ejercicio al aire libre.' };
  }
  return { level: 'Peligrosa', color: '#be123c', advice: 'Permanezca en interiores con filtración de aire.' };
}

export function computeMoonPhase(date: Date = new Date()): MoonPhaseInfo {
  const SYNODIC_MONTH = 29.53058867;
  const REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - REF_NEW_MOON) / 86400000;
  const ageDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phaseRatio = ageDays / SYNODIC_MONTH;
  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * phaseRatio)) / 2) * 100);

  if (ageDays < 1.84) return { phaseName: 'Luna nueva', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌑' };
  if (ageDays < 5.53) return { phaseName: 'Creciente iluminante', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌒' };
  if (ageDays < 9.22) return { phaseName: 'Cuarto creciente', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌓' };
  if (ageDays < 12.91) return { phaseName: 'Gibosa creciente', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌔' };
  if (ageDays < 16.61) return { phaseName: 'Luna llena', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌕' };
  if (ageDays < 20.3) return { phaseName: 'Gibosa menguante', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌖' };
  if (ageDays < 23.99) return { phaseName: 'Cuarto menguante', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌗' };
  if (ageDays < 27.68) return { phaseName: 'Menguante cóncava', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌘' };
  return { phaseName: 'Luna nueva', illuminationPct, ageDays: Number(ageDays.toFixed(1)), emoji: '🌑' };
}

export function evaluateWeatherAlerts(
  bundle: WeatherDataBundle,
  trend: BarometricTrend
): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  const { current, hourly } = bundle.forecast;
  const idx = findCurrentHourIndex(hourly.time, current.time);
  const next6hSlice = <T,>(arr: T[]) => arr.slice(idx, idx + 6);

  const codes6h = next6hSlice(hourly.weather_code);
  const hasStormNowOr6h =
    current.weather_code >= 95 || codes6h.some((c) => c >= 95);
  if (hasStormNowOr6h) {
    alerts.push({
      id: 'storm-wmo',
      severity: 'critical',
      title: 'Actividad tormentosa WMO (95–99)',
      detail: 'Se detecta tormenta eléctrica activa o inminente en las próximas 6 horas.',
      recommendation: 'Resguárdese bajo techo sólido y desconecte equipos sensibles.',
      metricValue: `WMO ${current.weather_code}`,
    });
  }

  const maxCape6h = Math.max(
    0,
    ...next6hSlice(hourly.cape).map((v) => v ?? 0)
  );
  const maxPop6h = Math.max(
    0,
    ...next6hSlice(hourly.precipitation_probability).map((v) => v ?? 0)
  );
  if (maxCape6h >= 1500 && maxPop6h >= 40) {
    alerts.push({
      id: 'convective-cape',
      severity: 'warning',
      title: 'Potencial convectivo elevado',
      detail: `CAPE previsto hasta ${Math.round(maxCape6h)} J/kg con ${Math.round(maxPop6h)}% de probabilidad de lluvia en 6 h.`,
      recommendation: 'Monitoree el radar Doppler ante posible formación rápida de núcleos tormentosos.',
      metricValue: `${Math.round(maxCape6h)} J/kg`,
    });
  }

  const maxGust6h = Math.max(
    current.wind_gusts_10m ?? 0,
    ...next6hSlice(hourly.wind_gusts_10m).map((v) => v ?? 0)
  );
  if (maxGust6h >= 50) {
    alerts.push({
      id: 'wind-gusts',
      severity: maxGust6h >= 75 ? 'critical' : 'warning',
      title: maxGust6h >= 75 ? 'Rachas de viento severas' : 'Aviso por rachas fuertes de viento',
      detail: `Ráfagas de hasta ${Math.round(maxGust6h)} km/h en la ventana actual o próximas 6 h.`,
      recommendation: 'Asegure objetos sueltos en balcones/azoteas y conduzca con precaución.',
      metricValue: `${Math.round(maxGust6h)} km/h`,
    });
  }

  if (trend.delta3h <= -2.5) {
    alerts.push({
      id: 'baro-drop',
      severity: 'warning',
      title: 'Caída barométrica rápida',
      detail: `Descenso de ${trend.delta3h.toFixed(1)} hPa en 3 horas, señal clásica de aproximación frontal o perturbación.`,
      recommendation: 'Espere cambios rápidos de viento, nubosidad y posible precipitación.',
      metricValue: `${trend.delta3h.toFixed(1)} hPa/3h`,
    });
  }

  if (current.apparent_temperature >= 38) {
    alerts.push({
      id: 'heat-stress',
      severity: current.apparent_temperature >= 42 ? 'critical' : 'warning',
      title: 'Estrés térmico por calor extremo',
      detail: `Sensación térmica actual de ${current.apparent_temperature.toFixed(1)} °C.`,
      recommendation: 'Hidrátese con frecuencia y evite esfuerzo físico bajo el sol.',
      metricValue: `${current.apparent_temperature.toFixed(1)} °C`,
    });
  }

  if (current.temperature_2m <= 0) {
    alerts.push({
      id: 'frost-risk',
      severity: 'warning',
      title: 'Condiciones de helada en superficie',
      detail: `Temperatura del aire en ${current.temperature_2m.toFixed(1)} °C.`,
      recommendation: 'Proteja cultivos sensibles, tuberías expuestas y extreme precaución por hielo vial.',
      metricValue: `${current.temperature_2m.toFixed(1)} °C`,
    });
  }

  const currentUv = hourly.uv_index[idx] ?? 0;
  if (currentUv >= 8) {
    alerts.push({
      id: 'uv-high',
      severity: 'advisory',
      title: 'Radiación UV muy alta / extrema',
      detail: `Índice UV actual en ${currentUv.toFixed(1)}.`,
      recommendation: 'Use protector solar FPS 50+, gafas UV y limite exposición directa.',
      metricValue: `UV ${currentUv.toFixed(1)}`,
    });
  }

  const currentVis = hourly.visibility[idx] ?? 20000;
  if (currentVis < 1000) {
    alerts.push({
      id: 'low-visibility',
      severity: 'warning',
      title: 'Visibilidad horizontal crítica',
      detail: `Visibilidad estimada de ${Math.round(currentVis)} metros.`,
      recommendation: 'Active luces antiniebla y reduzca velocidad en vías terrestres o aproximaciones.',
      metricValue: `${Math.round(currentVis)} m`,
    });
  }

  const usAqi = bundle.airQuality?.current.us_aqi ?? null;
  if (usAqi != null && usAqi >= 101) {
    alerts.push({
      id: 'air-quality',
      severity: usAqi >= 151 ? 'warning' : 'advisory',
      title: 'Calidad del aire degradada',
      detail: `Índice US AQI en ${Math.round(usAqi)} (${evaluateAqi(usAqi).level}).`,
      recommendation: evaluateAqi(usAqi).advice,
      metricValue: `AQI ${Math.round(usAqi)}`,
    });
  }

  const order: Record<WeatherAlert['severity'], number> = {
    critical: 0,
    warning: 1,
    advisory: 2,
  };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function computeModelConsensus(
  multiModel: MultiModelResponse | null,
  currentTime: string
): ModelConsensus {
  const specs: Array<{
    id: ModelSummary['id'];
    name: string;
    agency: string;
    resolution: string;
    tempKey: keyof MultiModelResponse['hourly'];
    rainKey: keyof MultiModelResponse['hourly'];
    windKey: keyof MultiModelResponse['hourly'];
    cloudKey: keyof MultiModelResponse['hourly'];
  }> = [
    {
      id: 'ecmwf_ifs025',
      name: 'ECMWF IFS 0.25°',
      agency: 'Centro Europeo (ECMWF)',
      resolution: '~25 km',
      tempKey: 'temperature_2m_ecmwf_ifs025',
      rainKey: 'precipitation_ecmwf_ifs025',
      windKey: 'wind_speed_10m_ecmwf_ifs025',
      cloudKey: 'cloud_cover_ecmwf_ifs025',
    },
    {
      id: 'gfs_seamless',
      name: 'NOAA GFS Seamless',
      agency: 'NOAA / NCEP (EE. UU.)',
      resolution: '~13–25 km',
      tempKey: 'temperature_2m_gfs_seamless',
      rainKey: 'precipitation_gfs_seamless',
      windKey: 'wind_speed_10m_gfs_seamless',
      cloudKey: 'cloud_cover_gfs_seamless',
    },
    {
      id: 'icon_seamless',
      name: 'DWD ICON Seamless',
      agency: 'Servicio Alemán (DWD)',
      resolution: '~13 km',
      tempKey: 'temperature_2m_icon_seamless',
      rainKey: 'precipitation_icon_seamless',
      windKey: 'wind_speed_10m_icon_seamless',
      cloudKey: 'cloud_cover_icon_seamless',
    },
  ];

  if (!multiModel || !multiModel.hourly?.time?.length) {
    return {
      models: specs.map((s) => ({
        id: s.id,
        name: s.name,
        agency: s.agency,
        resolution: s.resolution,
        currentTempC: null,
        maxTemp24hC: null,
        rain24hMm: null,
        currentWindKmh: null,
        currentCloudPct: null,
        available: false,
      })),
      confidenceScore: 72,
      confidenceLabel: 'Moderada',
      tempStdDevC: 0,
      rainSpreadMm: 0,
      summary: 'Solo el modelo principal está disponible en este instante; consenso multi-modelo en espera.',
    };
  }

  const idx = findCurrentHourIndex(multiModel.hourly.time, currentTime);

  const models: ModelSummary[] = specs.map((s) => {
    const temps = (multiModel.hourly[s.tempKey] as (number | null)[] | undefined) ?? [];
    const rains = (multiModel.hourly[s.rainKey] as (number | null)[] | undefined) ?? [];
    const winds = (multiModel.hourly[s.windKey] as (number | null)[] | undefined) ?? [];
    const clouds = (multiModel.hourly[s.cloudKey] as (number | null)[] | undefined) ?? [];

    const currentTempC = temps[idx] ?? null;
    const sliceTemps = temps.slice(idx, idx + 24).filter((v): v is number => v != null);
    const sliceRains = rains.slice(idx, idx + 24).filter((v): v is number => v != null);

    const maxTemp24hC = sliceTemps.length ? Math.max(...sliceTemps) : null;
    const rain24hMm = sliceRains.length
      ? Number(sliceRains.reduce((acc, v) => acc + v, 0).toFixed(1))
      : null;

    const currentWindKmh = winds[idx] ?? null;
    const currentCloudPct = clouds[idx] ?? null;

    return {
      id: s.id,
      name: s.name,
      agency: s.agency,
      resolution: s.resolution,
      currentTempC,
      maxTemp24hC,
      rain24hMm,
      currentWindKmh,
      currentCloudPct,
      available: currentTempC != null,
    };
  });

  const validTemps = models.map((m) => m.currentTempC).filter((v): v is number => v != null);
  const validRains = models.map((m) => m.rain24hMm).filter((v): v is number => v != null);
  const validWinds = models.map((m) => m.currentWindKmh).filter((v): v is number => v != null);

  const stdDev = (vals: number[]): number => {
    if (vals.length < 2) return 0;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
    return Math.sqrt(variance);
  };

  const tempStdDevC = Number(stdDev(validTemps).toFixed(2));
  const rainSpreadMm =
    validRains.length >= 2
      ? Number((Math.max(...validRains) - Math.min(...validRains)).toFixed(1))
      : 0;
  const windStd = stdDev(validWinds);

  const penalty = tempStdDevC * 9 + Math.min(25, rainSpreadMm * 1.4) + windStd * 0.8;
  const confidenceScore = Math.max(40, Math.min(99, Math.round(98 - penalty)));
  const confidenceLabel: ModelConsensus['confidenceLabel'] =
    confidenceScore >= 85 ? 'Alta' : confidenceScore >= 65 ? 'Moderada' : 'Baja';

  let summary = '';
  if (confidenceLabel === 'Alta') {
    summary = `Fuerte convergencia entre ECMWF, GFS e ICON (σT = ${tempStdDevC.toFixed(1)} °C, dispersión lluvia ${rainSpreadMm.toFixed(1)} mm). Escenario sinóptico muy fiable.`;
  } else if (confidenceLabel === 'Moderada') {
    summary = `Acuerdo moderado entre modelos (σT = ${tempStdDevC.toFixed(1)} °C, dispersión lluvia ${rainSpreadMm.toFixed(1)} mm). Posibles variaciones locales de nubosidad o chubascos.`;
  } else {
    summary = `Divergencia notable entre ECMWF, GFS e ICON (σT = ${tempStdDevC.toFixed(1)} °C, dispersión lluvia ${rainSpreadMm.toFixed(1)} mm). Vigile el radar en tiempo real para confirmar evolución.`;
  }

  return {
    models,
    confidenceScore,
    confidenceLabel,
    tempStdDevC,
    rainSpreadMm,
    summary,
  };
}

export function generateExpertDiagnosis(
  bundle: WeatherDataBundle,
  trend: BarometricTrend,
  consensus: ModelConsensus,
  alerts: WeatherAlert[]
): string {
  const { current, hourly } = bundle.forecast;
  const idx = findCurrentHourIndex(hourly.time, current.time);
  const wmo = getWmoInfo(current.weather_code);
  const dewPoint = hourly.dew_point_2m[idx] ?? current.temperature_2m - 4;
  const comfort = evaluateDewPointComfort(dewPoint);
  const cape = hourly.cape[idx] ?? 0;
  const capeInfo = evaluateCape(cape);
  const popNow = hourly.precipitation_probability[idx] ?? 0;
  const cardinal = getCardinalDirection(current.wind_direction_10m);

  const parts: string[] = [];
  parts.push(
    `Condición actual de ${wmo.label.toLowerCase()} con ${current.temperature_2m.toFixed(1)} °C (sensación ${current.apparent_temperature.toFixed(1)} °C) y ambiente ${comfort.level.toLowerCase()} (punto de rocío ${dewPoint.toFixed(1)} °C).`
  );
  parts.push(
    `Flujo en superficie del ${cardinal} a ${Math.round(current.wind_speed_10m)} km/h (rachas ${Math.round(current.wind_gusts_10m)} km/h) y barómetro en ${current.pressure_msl.toFixed(1)} hPa (${trend.label.toLowerCase()}, ${trend.delta3h >= 0 ? '+' : ''}${trend.delta3h.toFixed(1)} hPa/3h).`
  );
  parts.push(
    `Régimen convectivo: ${capeInfo.level.toLowerCase()} (CAPE ${Math.round(cape)} J/kg, prob. precipitación ${Math.round(popNow)}%) con consenso multi-modelo del ${consensus.confidenceScore}% (${consensus.confidenceLabel}).`
  );

  if (alerts.length > 0) {
    parts.push(`Prioridad operativa: ${alerts[0].title}.`);
  }
  return parts.join(' ');
}

// Conversión y formateo según sistema de unidades
export function formatTemp(tempC: number | null | undefined, units: UnitSystem, decimals = 1): string {
  if (tempC == null || Number.isNaN(tempC)) return '—';
  const val = units === 'imperial' ? (tempC * 9) / 5 + 32 : tempC;
  const unitLabel = units === 'imperial' ? '°F' : '°C';
  return `${val.toFixed(decimals)} ${unitLabel}`;
}

export function convertTempValue(tempC: number, units: UnitSystem): number {
  return units === 'imperial' ? (tempC * 9) / 5 + 32 : tempC;
}

export function getTempUnitSymbol(units: UnitSystem): string {
  return units === 'imperial' ? '°F' : '°C';
}

export function formatSpeed(kmh: number | null | undefined, units: UnitSystem, decimals = 0): string {
  if (kmh == null || Number.isNaN(kmh)) return '—';
  if (units === 'imperial') return `${(kmh * 0.621371).toFixed(decimals)} mph`;
  if (units === 'aviation') return `${(kmh * 0.539957).toFixed(decimals)} kt`;
  return `${kmh.toFixed(decimals)} km/h`;
}

export function convertSpeedValue(kmh: number, units: UnitSystem): number {
  if (units === 'imperial') return kmh * 0.621371;
  if (units === 'aviation') return kmh * 0.539957;
  return kmh;
}

export function getSpeedUnitSymbol(units: UnitSystem): string {
  if (units === 'imperial') return 'mph';
  if (units === 'aviation') return 'kt';
  return 'km/h';
}

export function formatPressure(hpa: number | null | undefined, units: UnitSystem): string {
  if (hpa == null || Number.isNaN(hpa)) return '—';
  if (units === 'imperial') return `${(hpa * 0.02953).toFixed(2)} inHg`;
  return `${hpa.toFixed(1)} hPa`;
}

export function formatPrecip(mm: number | null | undefined, units: UnitSystem): string {
  if (mm == null || Number.isNaN(mm)) return '—';
  if (units === 'imperial') return `${(mm / 25.4).toFixed(2)} in`;
  return `${mm.toFixed(1)} mm`;
}

export function formatVisibility(meters: number | null | undefined, units: UnitSystem): string {
  if (meters == null || Number.isNaN(meters)) return '—';
  if (units === 'imperial') return `${(meters / 1609.344).toFixed(1)} mi`;
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export function formatLocalTime(isoString: string): string {
  if (!isoString) return '—';
  const timePart = isoString.split('T')[1];
  if (timePart) return timePart.slice(0, 5);
  return isoString;
}

export function formatDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return 'Hoy';
  if (idx === 1) return 'Mañana';
  const d = new Date(`${isoDate}T12:00:00`);
  const weekday = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(d);
  const dayNum = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' }).format(d);
  return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)} ${dayNum}`;
}

export function generateWeatherBulletin(
  location: LocationInfo,
  bundle: WeatherDataBundle,
  trend: BarometricTrend,
  consensus: ModelConsensus,
  alerts: WeatherAlert[],
  units: UnitSystem
): string {
  const { current, hourly, daily } = bundle.forecast;
  const idx = findCurrentHourIndex(hourly.time, current.time);
  const wmo = getWmoInfo(current.weather_code);
  const dewPoint = hourly.dew_point_2m[idx] ?? current.temperature_2m;
  const vis = hourly.visibility[idx] ?? 10000;
  const cape = hourly.cape[idx] ?? 0;
  const uv = hourly.uv_index[idx] ?? 0;
  const freeze = hourly.freezing_level_height[idx];
  const beaufort = getBeaufortScale(current.wind_speed_10m);

  // Línea sintética estilo METAR
  const dateObj = new Date(current.time);
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  const windDirStr = String(Math.round(current.wind_direction_10m)).padStart(3, '0');
  const windKt = String(Math.round(current.wind_speed_10m * 0.539957)).padStart(2, '0');
  const gustKt = String(Math.round(current.wind_gusts_10m * 0.539957)).padStart(2, '0');
  const visMetar = vis >= 10000 ? '9999' : String(Math.round(vis)).padStart(4, '0');
  const cloudCode =
    current.cloud_cover < 15
      ? 'SKC'
      : current.cloud_cover < 45
      ? 'FEW025'
      : current.cloud_cover < 75
      ? 'SCT022'
      : current.cloud_cover < 95
      ? 'BKN018'
      : 'OVC015';
  const tempMetar = Math.round(current.temperature_2m);
  const dewMetar = Math.round(dewPoint);
  const fmtSigned = (n: number) => (n < 0 ? `M${String(Math.abs(n)).padStart(2, '0')}` : String(n).padStart(2, '0'));
  const qnh = Math.round(current.pressure_msl);
  const metarLine = `METAR SYNTH ${dd}${hh}${mm}L ${windDirStr}${windKt}G${gustKt}KT ${visMetar} ${cloudCode} ${fmtSigned(tempMetar)}/${fmtSigned(dewMetar)} Q${qnh} RMK WMO${current.weather_code} CAPE${Math.round(cape)}`;

  const lines = [
    '====================================================================',
    'BOLETÍN METEOROLÓGICO TÉCNICO EN TIEMPO REAL — ATMÓSFERAPRO',
    '====================================================================',
    `Estación / Zona : ${location.name}${location.admin1 ? `, ${location.admin1}` : ''} (${location.country})`,
    `Coordenadas     : ${location.latitude.toFixed(4)}°, ${location.longitude.toFixed(4)}° | Altitud: ${Math.round(bundle.forecast.elevation)} m s.n.m.`,
    `Hora local      : ${current.time.replace('T', ' ')} (${bundle.forecast.timezone_abbreviation})`,
    `Consenso NWP    : ${consensus.confidenceScore}% (${consensus.confidenceLabel}) [ECMWF IFS + NOAA GFS + DWD ICON]`,
    '',
    `[SYNTH METAR] ${metarLine}`,
    '',
    '--- CONDICIONES OBSERVADAS ---',
    `Tiempo presente : ${wmo.label} (WMO ${current.weather_code})`,
    `Temperatura     : ${formatTemp(current.temperature_2m, units)} (Sensación: ${formatTemp(current.apparent_temperature, units)})`,
    `Punto de rocío  : ${formatTemp(dewPoint, units)} | Humedad relativa: ${Math.round(current.relative_humidity_2m)}%`,
    `Viento (10 m)   : ${getCardinalDirection(current.wind_direction_10m)} (${Math.round(current.wind_direction_10m)}°) a ${formatSpeed(current.wind_speed_10m, units)} | Rachas: ${formatSpeed(current.wind_gusts_10m, units)} (Beaufort ${beaufort.force} - ${beaufort.name})`,
    `Barómetro (MSL) : ${formatPressure(current.pressure_msl, units)} | Superficie: ${formatPressure(current.surface_pressure, units)}`,
    `Tendencia 3h    : ${trend.delta3h >= 0 ? '+' : ''}${trend.delta3h.toFixed(1)} hPa (${trend.label}) — ${trend.interpretation}`,
    `Nubosidad       : ${Math.round(current.cloud_cover)}% | Visibilidad: ${formatVisibility(vis, units)}`,
    `Convección      : CAPE ${Math.round(cape)} J/kg (${evaluateCape(cape).level}) | UV: ${uv.toFixed(1)}`,
    `Isoterma 0 °C   : ${freeze != null ? `${Math.round(freeze)} m` : 'No disponible'}`,
    `Lluvia actual   : ${formatPrecip(current.precipitation, units)} | Rango hoy: ${formatTemp(daily.temperature_2m_min[0], units)} / ${formatTemp(daily.temperature_2m_max[0], units)}`,
    '',
    '--- ALERTAS Y VIGILANCIA ---',
    ...(alerts.length
      ? alerts.map((a) => `* [${a.severity.toUpperCase()}] ${a.title} (${a.metricValue}): ${a.detail}`)
      : ['* Sin alertas meteorológicas adversas activas en la ventana actual.']),
    '',
    '--- DIAGNÓSTICO SINÓPTICO ---',
    generateExpertDiagnosis(bundle, trend, consensus, alerts),
    '====================================================================',
  ];

  return lines.join('\n');
}

export function computeHourIsDay(
  hourIso: string,
  sunrises: string[] = [],
  sunsets: string[] = []
): number {
  const datePrefix = hourIso.slice(0, 10);
  const rise = sunrises.find((s) => s && s.startsWith(datePrefix));
  const set = sunsets.find((s) => s && s.startsWith(datePrefix));
  if (rise && set) {
    return hourIso >= rise && hourIso < set ? 1 : 0;
  }
  const hh = Number(hourIso.slice(11, 13));
  if (Number.isFinite(hh)) {
    return hh >= 6 && hh < 18 ? 1 : 0;
  }
  return 1;
}

export function evaluateMinutelyNowcast(
  minutely15: ForecastMinutely15 | undefined,
  currentTimeIso: string,
  currentPrecipMm = 0
): MinutelyNowcastInfo {
  const empty: MinutelyNowcastInfo = {
    hasRain: false,
    isRainingNow: false,
    minutesToStart: null,
    headline: '',
    subline: '',
    widgetAlert: '',
    slots: [],
  };

  if (!minutely15?.time?.length || !minutely15?.precipitation?.length) {
    return empty;
  }

  const targetMs = new Date(currentTimeIso).getTime();
  let startIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < minutely15.time.length; i++) {
    const ms = new Date(minutely15.time[i]).getTime();
    const diff = Math.abs(ms - targetMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      startIdx = i;
    }
  }

  const windowCount = Math.min(8, minutely15.time.length - startIdx);
  if (windowCount < 2) return empty;

  const rawValues: number[] = [];
  const labels: string[] = [];
  for (let k = 0; k < windowCount; k++) {
    const idx = startIdx + k;
    const val = Number(minutely15.precipitation[idx] ?? 0);
    rawValues.push(Number.isFinite(val) && val > 0 ? val : 0);
    labels.push(k === 0 ? 'Ahora' : `+${k * 15}m`);
  }

  if (currentPrecipMm > 0 && rawValues[0] === 0) {
    rawValues[0] = currentPrecipMm;
  }

  const maxMm = Math.max(0.8, ...rawValues);
  const wetIndices = rawValues
    .map((v, i) => (v >= 0.1 ? i : -1))
    .filter((i) => i >= 0);

  if (wetIndices.length === 0) {
    return empty;
  }

  const slots = rawValues.map((mm, i) => ({
    timeLabel: labels[i],
    mm,
    pctHeight: mm >= 0.05 ? Math.max(16, Math.round((mm / maxMm) * 100)) : 6,
  }));

  const isRainingNow = rawValues[0] >= 0.1;
  const total2h = rawValues.reduce((a, b) => a + b, 0);

  if (isRainingNow) {
    let clearIdx = -1;
    for (let i = 1; i < rawValues.length; i++) {
      if (rawValues[i] < 0.1) {
        clearIdx = i;
        break;
      }
    }
    const headline =
      clearIdx > 0
        ? `Precipitación activa · amaina en ~${clearIdx * 15} min`
        : 'Precipitación continua durante las próximas 2 h';
    const widgetAlert =
      clearIdx > 0 ? `☔ Amaina en ~${clearIdx * 15} min` : '☔ Lluvia continua (2h)';
    return {
      hasRain: true,
      isRainingNow: true,
      minutesToStart: 0,
      headline,
      subline: `Acumulado estimado próx. 2 h: ${total2h.toFixed(1)} mm (resolución 15 min)`,
      widgetAlert,
      slots,
    };
  }

  const firstWet = wetIndices[0];
  const minsToStart = firstWet * 15;
  const durationMins = wetIndices.length * 15;
  return {
    hasRain: true,
    isRainingNow: false,
    minutesToStart: minsToStart,
    headline: `Lluvia estimada en ~${minsToStart} min`,
    subline: `Ventana húmeda de ~${durationMins} min · acumulado ~${total2h.toFixed(1)} mm`,
    widgetAlert: `☔ Lluvia en ~${minsToStart} min`,
    slots,
  };
}

export function evaluateLifestyleIndices(bundle: WeatherDataBundle): LifestyleIndexItem[] {
  const { current, hourly } = bundle.forecast;
  const idx = findCurrentHourIndex(hourly.time, current.time);
  const vis = hourly.visibility[idx] ?? 10000;
  const uv = hourly.uv_index[idx] ?? 0;
  const gust = current.wind_gusts_10m;
  const rain = current.precipitation;
  const apparent = current.apparent_temperature;
  const hum = current.relative_humidity_2m;
  const rad = hourly.shortwave_radiation[idx] ?? 0;
  const usAqi = bundle.airQuality?.current?.us_aqi ?? 35;
  const dust = bundle.airQuality?.current?.dust ?? 0;

  let maxPop6h = 0;
  let sumRain6h = 0;
  for (let k = 0; k < 6 && idx + k < hourly.time.length; k++) {
    maxPop6h = Math.max(maxPop6h, hourly.precipitation_probability[idx + k] ?? 0);
    sumRain6h += hourly.precipitation[idx + k] ?? 0;
  }

  // 1. Conducción
  let driving: LifestyleIndexItem;
  if (vis < 2500 || rain >= 5 || gust >= 55 || current.weather_code >= 95) {
    driving = {
      id: 'driving',
      title: 'Conducción en vía',
      status: 'Precaución alta',
      level: 'poor',
      detail: vis < 2500 ? 'Visibilidad reducida en ruta' : 'Pavimento mojado o ráfagas fuertes',
    };
  } else if (vis < 6000 || rain >= 0.8 || gust >= 38) {
    driving = {
      id: 'driving',
      title: 'Conducción en vía',
      status: 'Atención',
      level: 'caution',
      detail: rain >= 0.8 ? 'Calzada húmeda, aumente distancia' : 'Viento lateral moderado',
    };
  } else {
    driving = {
      id: 'driving',
      title: 'Conducción en vía',
      status: 'Óptima',
      level: 'optimal',
      detail: 'Buena visibilidad y pavimento estable',
    };
  }

  // 2. Aire libre y deporte
  let outdoor: LifestyleIndexItem;
  if (rain >= 1.5 || current.weather_code >= 95 || apparent >= 37 || usAqi >= 115) {
    outdoor = {
      id: 'outdoor',
      title: 'Deporte / Exterior',
      status: 'Desfavorable',
      level: 'poor',
      detail:
        usAqi >= 115
          ? `Aire cargado (AQI ${Math.round(usAqi)})`
          : apparent >= 37
          ? 'Estrés térmico elevado, hidrátese'
          : 'Lluvia o actividad convectiva activa',
    };
  } else if (apparent >= 32 || uv >= 8 || usAqi >= 75 || maxPop6h >= 55) {
    outdoor = {
      id: 'outdoor',
      title: 'Deporte / Exterior',
      status: 'Moderado',
      level: 'caution',
      detail:
        uv >= 8
          ? `UV alto (${uv.toFixed(0)}), use protector`
          : apparent >= 32
          ? 'Bochorno moderado, prefiera sombra'
          : 'Posible chubasco aislado',
    };
  } else {
    outdoor = {
      id: 'outdoor',
      title: 'Deporte / Exterior',
      status: 'Ideal',
      level: 'optimal',
      detail: 'Confort térmico y aire limpio',
    };
  }

  // 3. Paraguas
  let umbrella: LifestyleIndexItem;
  if (rain >= 0.3 || maxPop6h >= 65 || sumRain6h >= 2.0) {
    umbrella = {
      id: 'umbrella',
      title: 'Paraguas (6 h)',
      status: 'Necesario',
      level: 'poor',
      detail: `Prob. ${Math.round(maxPop6h)}% · ~${sumRain6h.toFixed(1)} mm esperados`,
    };
  } else if (maxPop6h >= 35 || sumRain6h >= 0.4) {
    umbrella = {
      id: 'umbrella',
      title: 'Paraguas (6 h)',
      status: 'Preventivo',
      level: 'caution',
      detail: `Probabilidad media (${Math.round(maxPop6h)}%)`,
    };
  } else {
    umbrella = {
      id: 'umbrella',
      title: 'Paraguas (6 h)',
      status: 'No requerido',
      level: 'optimal',
      detail: `Baja probabilidad (${Math.round(maxPop6h)}%)`,
    };
  }

  // 4. Secado y ventilación
  let drying: LifestyleIndexItem;
  if (rain >= 0.2 || maxPop6h >= 60 || hum >= 86 || dust >= 55) {
    drying = {
      id: 'drying',
      title: 'Secado y Aire',
      status: 'Lento / Interior',
      level: 'poor',
      detail: dust >= 55 ? 'Polvo en suspensión elevado' : 'Alta humedad o riesgo de lluvia',
    };
  } else if (hum <= 68 && (rad >= 220 || current.wind_speed_10m >= 10)) {
    drying = {
      id: 'drying',
      title: 'Secado y Aire',
      status: 'Rápido',
      level: 'optimal',
      detail: 'Buena radiación y ventilación natural',
    };
  } else {
    drying = {
      id: 'drying',
      title: 'Secado y Aire',
      status: 'Normal',
      level: 'caution',
      detail: `Humedad ${Math.round(hum)}% · ventilación moderada`,
    };
  }

  return [driving, outdoor, umbrella, drying];
}
