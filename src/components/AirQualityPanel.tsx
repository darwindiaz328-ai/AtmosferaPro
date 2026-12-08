import React from 'react';
import { Wind } from 'lucide-react';
import type { AirQualityResponse } from '../types/weather';
import { evaluateAqi } from '../utils/meteoPhysics';

interface AirQualityPanelProps {
  airQuality: AirQualityResponse | null;
}

export const AirQualityPanel: React.FC<AirQualityPanelProps> = ({ airQuality }) => {
  const current = airQuality?.current;
  const usAqi = current?.us_aqi ?? null;
  const euAqi = current?.european_aqi ?? null;
  const aqiInfo = evaluateAqi(usAqi);

  const pollutants = [
    { name: 'PM2.5', desc: 'Partículas finas', val: current?.pm2_5, unit: 'µg/m³' },
    { name: 'PM10', desc: 'Partículas gruesas', val: current?.pm10, unit: 'µg/m³' },
    { name: 'O₃', desc: 'Ozono troposférico', val: current?.ozone, unit: 'µg/m³' },
    { name: 'NO₂', desc: 'Dióxido de nitrógeno', val: current?.nitrogen_dioxide, unit: 'µg/m³' },
    { name: 'SO₂', desc: 'Dióxido de azufre', val: current?.sulphur_dioxide, unit: 'µg/m³' },
    { name: 'CO', desc: 'Monóxido de carbono', val: current?.carbon_monoxide, unit: 'µg/m³' },
    { name: 'Polvo', desc: 'Aerosoles / Sahariano', val: current?.dust, unit: 'µg/m³' },
  ];

  return (
    <section className="panel-card glass-panel">
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Wind size={18} className="text-emerald" />
          <div>
            <h2>Calidad del Aire y Aerosoles (CAMS)</h2>
            <p className="panel-subtitle">Monitoreo atmosférico de material particulado y gases traza</p>
          </div>
        </div>
      </div>

      {!current ? (
        <div className="empty-box">Datos de calidad del aire temporalmente no disponibles para esta coordenada.</div>
      ) : (
        <>
          <div className="aqi-hero">
            <div className="aqi-score-box" style={{ borderColor: aqiInfo.color }}>
              <span className="aqi-lbl">US AQI</span>
              <strong className="mono" style={{ color: aqiInfo.color }}>
                {usAqi != null ? Math.round(usAqi) : '—'}
              </strong>
              <span className="aqi-cat" style={{ color: aqiInfo.color }}>
                {aqiInfo.level}
              </span>
            </div>

            <div className="aqi-details">
              <div className="aqi-eu mono">
                Índice Europeo (EAQI): <strong>{euAqi != null ? Math.round(euAqi) : '—'}</strong>
              </div>
              <p>{aqiInfo.advice}</p>
            </div>
          </div>

          <div className="pollutants-grid">
            {pollutants.map((p) => (
              <div key={p.name} className="pollutant-cell">
                <div className="pollutant-top">
                  <strong>{p.name}</strong>
                  <span className="mono">
                    {p.val != null ? `${p.val.toFixed(1)} ${p.unit}` : '—'}
                  </span>
                </div>
                <span className="pollutant-desc">{p.desc}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
};
