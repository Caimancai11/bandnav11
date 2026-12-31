import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bluetooth,
  BluetoothOff,
  Sun,
  Vibrate,
  X,
} from 'lucide-react';
import {
  ActiveRouteData,
  BandNotificationItem,
  BandScreenMode,
  BleDeviceState,
} from '../types/band';
import {
  formatDistanceEs,
  formatDurationEs,
  getManeuverLabelEs,
} from '../services/bleBandService';
import { ManeuverIcon } from './ManeuverIcon';

interface SmartBandDisplayProps {
  screenMode: BandScreenMode;
  onScreenModeChange: (mode: BandScreenMode) => void;
  route: ActiveRouteData | null;
  currentStepIndex: number;
  distanceToNextTurnMeters: number | null;
  isNavigating: boolean;
  activeNotification: BandNotificationItem | null;
  onDismissNotification: () => void;
  bleState: BleDeviceState;
  buzzKey: number;
  onTestVibration: () => void;
}

export const SmartBandDisplay: React.FC<SmartBandDisplayProps> = ({
  screenMode,
  onScreenModeChange,
  route,
  currentStepIndex,
  distanceToNextTurnMeters,
  isNavigating,
  activeNotification,
  onDismissNotification,
  bleState,
  buzzKey,
  onTestVibration,
}) => {
  const [brightness, setBrightness] = useState(95);
  const [clock, setClock] = useState(() => new Date());
  const [isBuzzing, setIsBuzzing] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000 * 15);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (buzzKey === 0) return;
    setIsBuzzing(true);
    const id = window.setTimeout(() => setIsBuzzing(false), 380);
    return () => window.clearTimeout(id);
  }, [buzzKey]);

  const currentStep = route?.steps[currentStepIndex] ?? null;
  const nextStep = route?.steps[currentStepIndex + 1] ?? null;

  const remainingMeters = route
    ? route.steps
        .slice(currentStepIndex)
        .reduce((acc, s, idx) => {
          if (idx === 0 && distanceToNextTurnMeters !== null) {
            return acc + distanceToNextTurnMeters;
          }
          return acc + s.distanceMeters;
        }, 0)
    : 0;

  const remainingSeconds = route
    ? route.steps
        .slice(currentStepIndex)
        .reduce((acc, s) => acc + s.durationSeconds, 0)
    : 0;

  const progressPct =
    route && route.steps.length > 0
      ? Math.min(100, Math.round(((currentStepIndex + 1) / route.steps.length) * 100))
      : 0;

  const hours = clock.toLocaleTimeString('es-ES', { hour: '2-digit' });
  const minutes = clock.toLocaleTimeString('es-ES', { minute: '2-digit' });
  const dateText = clock.toLocaleDateString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const stepDistanceDisplay =
    distanceToNextTurnMeters !== null
      ? formatDistanceEs(distanceToNextTurnMeters)
      : currentStep
        ? formatDistanceEs(currentStep.distanceMeters)
        : '--';

  const batteryDisplay = bleState.batteryLevel ?? 86;

  return (
    <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 flex flex-col items-center">
      {/* Header text */}
      <div className="w-full flex items-center justify-between mb-5">
        <div>
          <h2 className="text-base font-semibold text-[#111318] tracking-tight">
            Xiaomi Smart Band 11
          </h2>
          <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
            {bleState.status === 'connected'
              ? `${bleState.deviceName ?? 'Smart Band 11'} · Conectada`
              : 'Vista previa AMOLED 1,72" · Sin vínculo BLE'}
          </p>
        </div>
        <button
          type="button"
          onClick={onTestVibration}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-[#F2F4F7] hover:bg-[#E4E7EC] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Probar respuesta háptica"
        >
          <Vibrate className="w-3.5 h-3.5" />
          Vibrar
        </button>
      </div>

      {/* Mode Switcher */}
      <div
        className="w-full grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] rounded-xl mb-6"
        role="tablist"
        aria-label="Pantalla de la pulsera"
      >
        {(
          [
            { id: 'navigation', label: 'Mapa' },
            { id: 'notification', label: 'Alertas' },
            { id: 'watchface', label: 'Esfera' },
          ] as const
        ).map((tab) => {
          const active = screenMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onScreenModeChange(tab.id)}
              className={`py-1.5 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-[#111318] shadow-xs'
                  : 'text-[#667085] hover:text-[#111318]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Physical Hardware Capsule Assembly */}
      <div
        className={`relative flex flex-col items-center select-none my-1 ${
          isBuzzing ? 'animate-band-buzz' : ''
        }`}
      >
        {/* Top Fluoroelastomer Strap */}
        <div
          className="w-[104px] h-11 rounded-t-2xl bg-gradient-to-b from-[#1D2026] to-[#111318] border-x border-t border-[#2C313B]"
          aria-hidden="true"
        />

        {/* Metallic Graphite Bezel Capsule */}
        <div className="relative -my-2 z-10 w-[214px] h-[428px] rounded-[96px] p-[9px] bg-gradient-to-b from-[#3A3F4B] via-[#1C1F26] to-[#2C303A] shadow-[0_24px_48px_-14px_rgba(17,19,24,0.35)] ring-1 ring-black/60">
          {/* Inner 2.5D AMOLED Glass Screen (r_inner = 87px) */}
          <div
            className="relative w-full h-full rounded-[87px] bg-[#000000] overflow-hidden flex flex-col justify-between text-white border border-white/10"
            style={{ opacity: Math.max(0.45, brightness / 100) }}
          >
            {/* Subtle curved glass specular reflection */}
            <div
              className="pointer-events-none absolute inset-x-4 top-2 h-16 rounded-full bg-gradient-to-b from-white/[0.08] to-transparent"
              aria-hidden="true"
            />

            {/* Status Micro-bar inside AMOLED */}
            <div className="relative z-10 pt-5 px-7 flex items-center justify-between text-[11px] font-mono tabular-nums text-white/75">
              <span>
                {hours}:{minutes}
              </span>
              <span className="flex items-center gap-1.5">
                {bleState.status === 'connected' ? (
                  <Bluetooth className="w-3 h-3 text-[#38BDF8]" />
                ) : (
                  <BluetoothOff className="w-3 h-3 text-white/40" />
                )}
                <span>{batteryDisplay}%</span>
              </span>
            </div>

            {/* SCREEN 1: GOOGLE MAPS TURN-BY-TURN */}
            {screenMode === 'navigation' && (
              <div className="relative z-10 flex-1 flex flex-col justify-between px-5 pt-3 pb-7">
                {currentStep ? (
                  <>
                    <div className="flex flex-col items-center text-center mt-2">
                      <div
                        className={`w-20 h-20 rounded-full flex items-center justify-center mb-3 ${
                          currentStep.maneuver === 'DESTINATION'
                            ? 'bg-[#FF6900]/20 text-[#FF6900]'
                            : 'bg-[#22C55E]/15 text-[#4ADE80]'
                        }`}
                      >
                        <ManeuverIcon maneuver={currentStep.maneuver} size={46} />
                      </div>

                      <div className="font-mono tabular-nums text-[30px] leading-none font-semibold tracking-tight text-white">
                        {stepDistanceDisplay}
                      </div>

                      <p className="mt-3 text-[13px] leading-snug font-medium text-white/95 line-clamp-3 px-1">
                        {currentStep.instruction || getManeuverLabelEs(currentStep.maneuver)}
                      </p>
                    </div>

                    {/* Next step & ETA footer */}
                    <div className="space-y-2.5 mt-2">
                      {nextStep && (
                        <div className="flex items-center justify-center gap-1.5 text-[11px] text-white/65 border-t border-white/10 pt-2.5">
                          <span className="shrink-0 text-white/45">Luego</span>
                          <ManeuverIcon
                            maneuver={nextStep.maneuver}
                            size={14}
                            className="text-white/80 shrink-0"
                          />
                          <span className="truncate max-w-[104px]">
                            {getManeuverLabelEs(nextStep.maneuver)}
                          </span>
                        </div>
                      )}

                      <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#4ADE80] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/70 px-1">
                        <span>{formatDurationEs(remainingSeconds)}</span>
                        <span>{formatDistanceEs(remainingMeters)}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
                    <div className="w-16 h-16 rounded-full bg-white/[0.06] flex items-center justify-center text-white/50 mb-4">
                      <ManeuverIcon maneuver="STRAIGHT" size={34} />
                    </div>
                    <p className="text-sm font-medium text-white/90">
                      Maps listo
                    </p>
                    <p className="text-[11px] text-white/55 mt-1.5 leading-relaxed">
                      Calcula una ruta en el panel para proyectar los giros aquí.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* SCREEN 2: INCOMING NOTIFICATION */}
            {screenMode === 'notification' && (
              <div className="relative z-10 flex-1 flex flex-col justify-between px-5 pt-3 pb-7">
                {activeNotification ? (
                  <>
                    <div className="mt-2">
                      <div
                        className="w-8 h-1 rounded-full mx-auto mb-3.5"
                        style={{
                          backgroundColor:
                            activeNotification.appId === 'whatsapp'
                              ? '#22C55E'
                              : activeNotification.appId === 'telegram'
                                ? '#38BDF8'
                                : activeNotification.appId === 'maps'
                                  ? '#4ADE80'
                                  : '#FF6900',
                        }}
                      />
                      <div className="text-center text-[11px] text-white/60 font-mono tabular-nums">
                        {activeNotification.appName} · {activeNotification.timestamp}
                      </div>
                      <h3 className="mt-2 text-center text-[15px] font-semibold text-white leading-tight line-clamp-2">
                        {activeNotification.sender}
                      </h3>
                      <p className="mt-3 text-[13px] leading-relaxed text-white/85 text-center line-clamp-5">
                        {activeNotification.message}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={onDismissNotification}
                      className="mx-auto inline-flex items-center justify-center gap-1.5 w-32 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-medium text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Descartar
                    </button>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center px-3">
                    <p className="text-sm font-medium text-white/85">
                      Sin alertas pendientes
                    </p>
                    <p className="text-[11px] text-white/50 mt-1.5 leading-relaxed">
                      Envía una notificación de prueba desde el gestor para verla en tu pulsera.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* SCREEN 3: HYPEROS WATCHFACE */}
            {screenMode === 'watchface' && (
              <div className="relative z-10 flex-1 flex flex-col items-center justify-between px-5 pt-6 pb-8">
                <div className="text-center mt-2">
                  <div className="font-display font-bold text-[58px] leading-[0.95] tracking-tight tabular-nums text-white">
                    {hours}
                  </div>
                  <div className="font-display font-bold text-[58px] leading-[0.95] tracking-tight tabular-nums text-[#FF6900]">
                    {minutes}
                  </div>
                  <div className="mt-3 text-xs text-white/70 capitalize">
                    {dateText}
                  </div>
                </div>

                <div className="w-full space-y-2 border-t border-white/12 pt-3 text-center">
                  <div className="text-[11px] text-white/60">
                    {isNavigating && route
                      ? `Guía activa · ${formatDurationEs(remainingSeconds)}`
                      : route
                        ? `Ruta lista · ${formatDistanceEs(route.totalDistanceMeters)}`
                        : 'En espera de ruta'}
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono tabular-nums text-white/50">
                    <BatteryCharging className="w-3.5 h-3.5 text-[#4ADE80]" />
                    <span>{batteryDisplay}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Fluoroelastomer Strap */}
        <div
          className="w-[104px] h-11 rounded-b-2xl bg-gradient-to-t from-[#1D2026] to-[#111318] border-x border-b border-[#2C313B]"
          aria-hidden="true"
        />
      </div>

      {/* AMOLED Brightness Control */}
      <div className="w-full mt-5 pt-4 border-t border-[#EAECF0] space-y-2">
        <div className="flex items-center justify-between text-xs text-[#475467]">
          <span className="inline-flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[#667085]" />
            Brillo pantalla AMOLED
          </span>
          <span className="font-mono tabular-nums text-[#111318]">{brightness}%</span>
        </div>
        <input
          type="range"
          min={45}
          max={100}
          value={brightness}
          onChange={(e) => setBrightness(Number(e.target.value))}
          aria-label="Brillo de la pantalla AMOLED"
          className="w-full accent-[#FF6900] cursor-pointer"
        />
      </div>
    </div>
  );
};
