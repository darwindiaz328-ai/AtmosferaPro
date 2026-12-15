import React from 'react';
import { CloudRain } from 'lucide-react';
import type { MinutelyNowcastInfo } from '../types/weather';

interface MinutelyRainBannerProps {
  nowcast: MinutelyNowcastInfo;
}

export const MinutelyRainBanner: React.FC<MinutelyRainBannerProps> = ({ nowcast }) => {
  if (!nowcast.hasRain || nowcast.slots.length === 0) {
    return null;
  }

  return (
    <section className="panel-card panel-compact glass-panel nowcast-card">
      <div className="nowcast-head">
        <span className="nowcast-icon-pill">
          <CloudRain size={15} />
        </span>
        <div className="nowcast-texts">
          <h3>{nowcast.headline}</h3>
          <p>{nowcast.subline}</p>
        </div>
        <span className="nowcast-live-tag mono">15 MIN</span>
      </div>

      <div className="nowcast-bars-grid" role="img" aria-label={nowcast.headline}>
        {nowcast.slots.map((slot) => (
          <div key={slot.timeLabel} className="nowcast-col">
            <div className="nowcast-bar-well">
              <div
                className={`nowcast-bar-fill ${slot.mm >= 0.1 ? 'wet' : 'dry'}`}
                style={{ height: `${slot.pctHeight}%` }}
                title={`${slot.timeLabel}: ${slot.mm.toFixed(2)} mm`}
              />
            </div>
            <span className="nowcast-time mono">{slot.timeLabel}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
