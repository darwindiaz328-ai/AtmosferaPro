import React, { useId } from 'react';
import { getWmoInfo } from '../utils/meteoPhysics';

interface WeatherIconProps {
  code: number;
  isDay?: number;
  size?: number;
  className?: string;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({
  code,
  isDay = 1,
  size = 24,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const info = getWmoInfo(code);

  const sunGrad = `sun-${uid}`;
  const moonGrad = `moon-${uid}`;
  const cloudGrad = `cloud-${uid}`;
  const rainGrad = `rain-${uid}`;
  const boltGrad = `bolt-${uid}`;

  const renderDefs = () => (
    <defs>
      <radialGradient id={sunGrad} cx="38%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#f59e0b" />
      </radialGradient>
      <linearGradient id={moonGrad} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f8fafc" />
        <stop offset="55%" stopColor="#cbd5e1" />
        <stop offset="100%" stopColor="#94a3b8" />
      </linearGradient>
      <linearGradient id={cloudGrad} x1="20%" y1="0%" x2="80%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
        <stop offset="65%" stopColor="#cbd5e1" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.82" />
      </linearGradient>
      <linearGradient id={rainGrad} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="100%" stopColor="#0ea5e9" />
      </linearGradient>
      <linearGradient id={boltGrad} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="100%" stopColor="#f59e0b" />
      </linearGradient>
    </defs>
  );

  const cloudShape = (translateY = 0, scale = 1) => (
    <g transform={`translate(0 ${translateY}) scale(${scale})`}>
      <path
        d="M18.5 34h16.2a7.3 7.3 0 0 0 .7-14.56A10.2 10.2 0 0 0 15.6 17a6.6 6.6 0 0 0 2.9 17Z"
        fill={`url(#${cloudGrad})`}
      />
      <path
        d="M18.5 34h16.2a7.3 7.3 0 0 0 .7-14.56A10.2 10.2 0 0 0 15.6 17a6.6 6.6 0 0 0 2.9 17Z"
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.9"
      />
    </g>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={`wx-svg-icon ${className}`}
      aria-hidden="true"
    >
      {renderDefs()}

      {info.iconKey === 'sun' &&
        (isDay ? (
          <g>
            <circle cx="24" cy="24" r="15" fill="#facc15" opacity="0.16" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1="24"
                y1="5.5"
                x2="24"
                y2="9.2"
                stroke="#fde047"
                strokeWidth="2.2"
                strokeLinecap="round"
                transform={`rotate(${deg} 24 24)`}
              />
            ))}
            <circle cx="24" cy="24" r="10.5" fill={`url(#${sunGrad})`} />
          </g>
        ) : (
          <g>
            <circle cx="24" cy="24" r="14" fill="#818cf8" opacity="0.14" />
            <path
              d="M30.5 13.2A11.8 11.8 0 1 0 36.8 29a9.6 9.6 0 0 1-6.3-15.8Z"
              fill={`url(#${moonGrad})`}
            />
            <circle cx="34" cy="14" r="1.3" fill="#e2e8f0" opacity="0.85" />
            <circle cx="38" cy="20" r="1" fill="#bae6fd" opacity="0.7" />
          </g>
        ))}

      {info.iconKey === 'partly-cloudy' && (
        <g>
          {isDay ? (
            <>
              <circle cx="17" cy="17" r="10" fill="#facc15" opacity="0.18" />
              <circle cx="17" cy="17" r="7.5" fill={`url(#${sunGrad})`} />
            </>
          ) : (
            <path
              d="M20.5 9.5A8.5 8.5 0 1 0 25 21a7 7 0 0 1-4.5-11.5Z"
              fill={`url(#${moonGrad})`}
            />
          )}
          {cloudShape(4, 1)}
        </g>
      )}

      {info.iconKey === 'cloud' && (
        <g>
          <path
            d="M14 26h14a5.5 5.5 0 0 0 .5-11A7.8 7.8 0 0 0 13.4 13 5 5 0 0 0 14 26Z"
            fill="#64748b"
            opacity="0.45"
            transform="translate(7 -2)"
          />
          {cloudShape(3, 1)}
        </g>
      )}

      {info.iconKey === 'fog' && (
        <g>
          {cloudShape(-2, 0.96)}
          <line x1="12" y1="35" x2="36" y2="35" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="15" y1="40" x2="33" y2="40" stroke="#64748b" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {info.iconKey === 'drizzle' && (
        <g>
          {cloudShape(-3, 0.98)}
          {[18, 25, 32].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1={34 + (idx % 2) * 2}
              x2={x - 1.8}
              y2={39 + (idx % 2) * 2}
              stroke={`url(#${rainGrad})`}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          ))}
        </g>
      )}

      {info.iconKey === 'rain' && (
        <g>
          {cloudShape(-4, 0.98)}
          {[17, 24, 31].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1={33}
              x2={x - 2.8}
              y2={41 + (idx === 1 ? 2 : 0)}
              stroke={`url(#${rainGrad})`}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          ))}
        </g>
      )}

      {info.iconKey === 'snow' && (
        <g>
          {cloudShape(-4, 0.98)}
          {[17, 24, 31].map((x, idx) => (
            <circle
              key={x}
              cx={x}
              cy={37 + (idx % 2) * 3}
              r="2.2"
              fill="#e0f2fe"
            />
          ))}
        </g>
      )}

      {info.iconKey === 'storm' && (
        <g>
          {cloudShape(-5, 0.98)}
          <polygon
            points="25,29 19.5,38 24.2,38 22.2,45 30.5,35.2 25.6,35.2"
            fill={`url(#${boltGrad})`}
          />
          <line x1="15.5" y1="33" x2="13.5" y2="39" stroke={`url(#${rainGrad})`} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="34" y1="33" x2="32" y2="39" stroke={`url(#${rainGrad})`} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};
