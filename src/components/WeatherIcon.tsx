import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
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
  const info = getWmoInfo(code);

  switch (info.iconKey) {
    case 'sun':
      return isDay ? (
        <Sun size={size} className={`icon-sun ${className}`} />
      ) : (
        <Moon size={size} className={`icon-moon ${className}`} />
      );
    case 'partly-cloudy':
      return isDay ? (
        <CloudSun size={size} className={`icon-partly ${className}`} />
      ) : (
        <CloudMoon size={size} className={`icon-moon ${className}`} />
      );
    case 'cloud':
      return <Cloud size={size} className={`icon-cloud ${className}`} />;
    case 'fog':
      return <CloudFog size={size} className={`icon-fog ${className}`} />;
    case 'drizzle':
      return <CloudDrizzle size={size} className={`icon-rain ${className}`} />;
    case 'rain':
      return <CloudRain size={size} className={`icon-rain ${className}`} />;
    case 'snow':
      return <CloudSnow size={size} className={`icon-snow ${className}`} />;
    case 'storm':
      return <CloudLightning size={size} className={`icon-storm ${className}`} />;
    default:
      return <CloudSun size={size} className={className} />;
  }
};
