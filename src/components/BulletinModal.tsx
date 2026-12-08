import React, { useState } from 'react';
import { Check, Copy, Download, FileText, Share2, X } from 'lucide-react';
import { shareNativeText, triggerHaptic } from '../utils/nativeBridge';

interface BulletinModalProps {
  open: boolean;
  bulletinText: string;
  locationName: string;
  onClose: () => void;
}

export const BulletinModal: React.FC<BulletinModalProps> = ({
  open,
  bulletinText,
  locationName,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    triggerHaptic('light');
    try {
      await navigator.clipboard.writeText(bulletinText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso
    }
  };

  const handleShare = async () => {
    triggerHaptic('medium');
    const shared = await shareNativeText(
      `Boletín Meteorológico — ${locationName}`,
      bulletinText
    );
    if (!shared) {
      await handleCopy();
    }
  };

  const handleDownload = () => {
    triggerHaptic('light');
    const blob = new Blob([bulletinText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = locationName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.href = url;
    a.download = `boletin-meteo-${safeName}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Boletín Meteorológico Técnico">
      <div className="modal-card glass-panel">
        <div className="modal-head">
          <div className="panel-title-wrap">
            <FileText size={18} className="text-sky" />
            <div>
              <h2>Boletín Técnico y METAR Sintético</h2>
              <p className="panel-subtitle">Reporte operacional listo para compartir, bitácora o archivo</p>
            </div>
          </div>

          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar boletín">
            <X size={18} />
          </button>
        </div>

        <pre className="bulletin-pre mono">{bulletinText}</pre>

        <div className="modal-actions">
          <button type="button" className="btn-ghost" onClick={handleCopy}>
            {copied ? <Check size={15} className="text-emerald" /> : <Copy size={15} />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
          <button type="button" className="btn-ghost" onClick={handleDownload}>
            <Download size={15} />
            <span>.txt</span>
          </button>
          <button type="button" className="btn-primary" onClick={handleShare}>
            <Share2 size={15} />
            <span>Compartir</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default BulletinModal;
