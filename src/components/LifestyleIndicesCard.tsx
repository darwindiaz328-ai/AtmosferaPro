import React from 'react';
import { Activity, Car, Shirt, Umbrella } from 'lucide-react';
import type { LifestyleIndexItem } from '../types/weather';

interface LifestyleIndicesCardProps {
  items: LifestyleIndexItem[];
}

export const LifestyleIndicesCard: React.FC<LifestyleIndicesCardProps> = ({ items }) => {
  if (!items.length) return null;

  const getIcon = (id: LifestyleIndexItem['id']) => {
    switch (id) {
      case 'driving':
        return <Car size={14} />;
      case 'outdoor':
        return <Activity size={14} />;
      case 'umbrella':
        return <Umbrella size={14} />;
      case 'drying':
        return <Shirt size={14} />;
    }
  };

  return (
    <section className="panel-card panel-compact glass-panel lifestyle-panel">
      <div className="panel-header panel-header-tight">
        <div className="panel-title-wrap">
          <Activity size={16} className="text-sky" />
          <h2>Índices de Vida y Operatividad</h2>
        </div>
      </div>

      <div className="lifestyle-grid">
        {items.map((item) => (
          <div key={item.id} className="lifestyle-tile">
            <div className="lifestyle-top">
              <span className={`lifestyle-icon level-${item.level}`}>{getIcon(item.id)}</span>
              <span className="lifestyle-title">{item.title}</span>
              <span className={`lifestyle-dot dot-${item.level}`} aria-hidden="true" />
            </div>
            <div className={`lifestyle-status status-${item.level}`}>{item.status}</div>
            <p className="lifestyle-detail">{item.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
