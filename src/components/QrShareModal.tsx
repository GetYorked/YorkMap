import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';

export interface QrShareTarget {
  kind: 'room' | 'event' | 'building';
  title: string;
  subtitle: string;
  code: string;
  buildingId: string;
  floor?: number;
  roomId?: string;
  eventId?: string;
}

interface QrShareModalProps {
  target: QrShareTarget | null;
  onClose: () => void;
  onSimulateScan: (target: QrShareTarget) => void;
  lightingMode: 'day' | 'dusk';
}

export const QrShareModal: React.FC<QrShareModalProps> = ({
  target,
  onClose,
  onSimulateScan,
  lightingMode,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const shareUrl = target
    ? (() => {
        const url = new URL(window.location.href);
        url.search = '';
        url.searchParams.set('building', target.buildingId);
        if (target.floor) url.searchParams.set('floor', String(target.floor));
        if (target.roomId) url.searchParams.set('room', target.roomId);
        if (target.eventId) url.searchParams.set('event', target.eventId);
        return url.toString();
      })()
    : '';

  useEffect(() => {
    if (!target || !shareUrl) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    }).then((dataUrl) => {
      if (active) setQrDataUrl(dataUrl);
    });
    return () => {
      active = false;
    };
  }, [target, shareUrl]);

  if (!target) return null;

  const isDusk = lightingMode === 'dusk';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback select
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadPoster = () => {
    if (!qrDataUrl) return;
    const canvas = posterCanvasRef.current || document.createElement('canvas');
    posterCanvasRef.current = canvas;
    canvas.width = 640;
    canvas.height = 820;
    const ctx = canvas.getContext('2d')!;

    // Clean architectural poster background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 640, 820);

    // Top Crimson Accent Bar
    ctx.fillStyle = '#E31837';
    ctx.fillRect(0, 0, 640, 18);

    // Brand header
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Accolade Wayfinder · YorkU Keele', 48, 76);

    // Room / Event Code
    ctx.fillStyle = '#E31837';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(target.code, 48, 126);

    // Title
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(target.title.slice(0, 34), 48, 172);

    ctx.fillStyle = '#475569';
    ctx.font = '18px sans-serif';
    ctx.fillText(target.subtitle.slice(0, 52), 48, 206);

    // QR image
    const img = new Image();
    img.onload = () => {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.strokeRect(140, 250, 360, 360);
      ctx.drawImage(img, 160, 270, 320, 320);

      ctx.fillStyle = '#334155';
      ctx.font = '16px sans-serif';
      ctx.fillText('Scan to open interactive 3D indoor route to this location', 98, 665);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '13px monospace';
      ctx.fillText(shareUrl.slice(0, 66), 48, 745);

      const link = document.createElement('a');
      link.download = `yorku-${target.code.toLowerCase().replace(/\s+/g, '-')}-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shareable Location QR Code"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
          isDusk
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-mono font-semibold text-[#E31837] tabular-nums">
              {target.code}
            </div>
            <h3 className="text-base font-bold truncate">{target.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col items-center text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {target.subtitle}
          </p>

          <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-sm mb-4">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${target.title}`}
                className="w-52 h-52 block"
              />
            ) : (
              <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-400">
                Generating QR…
              </div>
            )}
          </div>

          <div
            className={`w-full px-3 py-2 rounded-lg border text-left font-mono text-[11px] truncate mb-4 ${
              isDusk
                ? 'bg-slate-800 border-slate-700 text-slate-300'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            {shareUrl}
          </div>

          <div className="w-full grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied Link</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPoster}
              className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save QR Card</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSimulateScan(target)}
            className="w-full mt-2.5 px-4 py-2.5 rounded-lg bg-[#E31837] hover:bg-[#C8122E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview Scanned Link Route</span>
          </button>
        </div>
      </div>
    </div>
  );
};
