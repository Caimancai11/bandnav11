import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Automatically suppress once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  return (
    <>
      <div className="bg-white border border-[#E4E7EC] rounded-2xl p-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#111318]">
            Instalar en tu móvil
          </h3>
          <p className="text-xs text-[#667085] mt-0.5 leading-relaxed">
            {isInstallable
              ? 'Añade BandNav 11 a tu pantalla de inicio como app nativa.'
              : isIOS
                ? 'Instálala en iPhone desde el botón Compartir de Safari.'
                : 'Instálala en Android o iPhone para usar GPS y Bluetooth en pantalla completa.'}
          </p>
        </div>

        {isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#FF6900] hover:bg-[#E05C00] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Instalar app
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111318] border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Cómo instalar
          </button>
        )}
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="text-base font-semibold text-[#111318]"
                >
                  Instalar BandNav 11 en tu móvil
                </h3>
                <p className="text-xs text-[#667085] mt-1">
                  Funciona como aplicación independiente a pantalla completa (PWA) con soporte sin conexión.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="p-1.5 text-[#667085] hover:text-[#111318] rounded-lg hover:bg-[#F2F4F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-[#344054]">
              {!isIOS && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#111318]">
                    Android (Google Chrome · recomendado para Bluetooth BLE)
                  </div>
                  <ol className="space-y-1 text-xs text-[#475467] list-decimal list-inside leading-relaxed">
                    <li>Abre el enlace de esta app en Google Chrome en tu móvil.</li>
                    <li>
                      Toca el menú <strong>⋮</strong> arriba a la derecha.
                    </li>
                    <li>
                      Pulsa <strong>Añadir a pantalla de inicio</strong> o{' '}
                      <strong>Instalar aplicación</strong>.
                    </li>
                  </ol>
                </div>
              )}

              {(!isAndroid || isIOS) && (
                <div className="space-y-1.5 pt-3 border-t border-[#EAECF0]">
                  <div className="text-xs font-semibold text-[#111318] flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-[#667085]" />
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="space-y-1 text-xs text-[#475467] list-decimal list-inside leading-relaxed">
                    <li>Abre esta página en Safari desde tu iPhone.</li>
                    <li>
                      Toca el botón <strong>Compartir</strong> en la barra inferior.
                    </li>
                    <li>
                      Desliza hacia abajo y selecciona{' '}
                      <strong>Añadir a pantalla de inicio</strong>.
                    </li>
                  </ol>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#344054] border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                    Enlace copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar enlace
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#111318] hover:bg-[#292D36] rounded-lg transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
