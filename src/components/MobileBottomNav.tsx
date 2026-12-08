import React from 'react';
import { CalendarDays, Cpu, Gauge, Radar, ThermometerSun, type LucideIcon } from 'lucide-react';
import { triggerHaptic } from '../utils/nativeBridge';

export type AppTab = 'now' | 'radar' | 'sensors' | 'daily' | 'models';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  alertCount: number;
}

const TABS: Array<{ id: AppTab; label: string; icon: LucideIcon }> = [
  { id: 'now', label: 'Ahora', icon: ThermometerSun },
  { id: 'radar', label: 'Radar', icon: Radar },
  { id: 'sensors', label: 'Sensores', icon: Gauge },
  { id: 'daily', label: '10 Días', icon: CalendarDays },
  { id: 'models', label: 'Modelos', icon: Cpu },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onChangeTab,
  alertCount,
}) => {
  return (
    <div className="floating-dock-wrap">
      <nav className="mobile-bottom-nav" aria-label="Navegación principal">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`bottom-nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => {
                if (!isActive) {
                  triggerHaptic('light');
                  onChangeTab(tab.id);
                }
              }}
              aria-current={isActive ? 'page' : undefined}
            >
              <div className="bottom-nav-icon-wrap">
                <Icon size={19} strokeWidth={isActive ? 2.3 : 1.8} />
                {tab.id === 'now' && alertCount > 0 && (
                  <span className="nav-alert-dot" aria-label={`${alertCount} alertas activas`}>
                    {alertCount}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
