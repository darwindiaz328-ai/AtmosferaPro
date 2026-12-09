import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ModuleErrorBoundaryProps {
  moduleName: string;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ModuleErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Error inesperado al renderizar el módulo.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="panel-card panel-compact glass-panel error-stage">
          <AlertTriangle size={28} className="text-amber" />
          <h2>No se pudo mostrar {this.props.moduleName}</h2>
          <p>{this.state.message}</p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              <RefreshCw size={14} />
              <span>Reintentar módulo</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => window.location.reload()}
            >
              <span>Recargar app</span>
            </button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
