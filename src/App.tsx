import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Bluetooth, BluetoothConnected } from 'lucide-react';
import {
  ActiveRouteData,
  AppSection,
  BandNotificationItem,
  BandScreenMode,
  BleDeviceState,
  BlePacketLog,
  NotificationAppId,
  NotificationAppRule,
} from './types/band';
import {
  BLE_ALERT_CATEGORIES,
  calculateHaversineMeters,
  connectXiaomiBand,
  disconnectXiaomiBand,
  dispatchNavigationStepToBand,
  dispatchNotificationToBand,
  formatDistanceEs,
  getManeuverSymbol,
  isWebBluetoothSupported,
  triggerBandVibrationTest,
} from './services/bleBandService';
import { SmartBandDisplay } from './components/SmartBandDisplay';
import { MapsNavigationPanel } from './components/MapsNavigationPanel';
import { NotificationsCenter } from './components/NotificationsCenter';
import { BluetoothConnectionPanel } from './components/BluetoothConnectionPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

const STORAGE_RULES_KEY = 'bandnav11_rules_v1';
const STORAGE_HISTORY_KEY = 'bandnav11_history_v1';

const DEFAULT_RULES: NotificationAppRule[] = [
  {
    id: 'maps',
    name: 'Google Maps',
    category: 'Navegación',
    enabled: true,
    vibration: 'double',
    allowDuringNav: true,
    bleCategoryId: BLE_ALERT_CATEGORIES.SIMPLE_ALERT,
    accentColor: '#22C55E',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    category: 'Mensajería',
    enabled: true,
    vibration: 'double',
    allowDuringNav: true,
    bleCategoryId: BLE_ALERT_CATEGORIES.INSTANT_MESSAGE,
    accentColor: '#22C55E',
  },
  {
    id: 'calls',
    name: 'Llamadas entrantes',
    category: 'Comunicación',
    enabled: true,
    vibration: 'long',
    allowDuringNav: true,
    bleCategoryId: BLE_ALERT_CATEGORIES.CALL,
    accentColor: '#FF6900',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    category: 'Mensajería',
    enabled: true,
    vibration: 'single',
    allowDuringNav: true,
    bleCategoryId: BLE_ALERT_CATEGORIES.INSTANT_MESSAGE,
    accentColor: '#38BDF8',
  },
  {
    id: 'sms',
    name: 'Mensajes SMS',
    category: 'Comunicación',
    enabled: true,
    vibration: 'single',
    allowDuringNav: false,
    bleCategoryId: BLE_ALERT_CATEGORIES.SMS_MMS,
    accentColor: '#3B82F6',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    category: 'Productividad',
    enabled: true,
    vibration: 'single',
    allowDuringNav: false,
    bleCategoryId: BLE_ALERT_CATEGORIES.EMAIL,
    accentColor: '#EF4444',
  },
  {
    id: 'calendar',
    name: 'Calendario',
    category: 'Productividad',
    enabled: true,
    vibration: 'triple',
    allowDuringNav: true,
    bleCategoryId: BLE_ALERT_CATEGORIES.SCHEDULE,
    accentColor: '#F59E0B',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    category: 'Mensajería',
    enabled: false,
    vibration: 'none',
    allowDuringNav: false,
    bleCategoryId: BLE_ALERT_CATEGORIES.SIMPLE_ALERT,
    accentColor: '#EC4899',
  },
];

function loadSavedRules(): NotificationAppRule[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_RULES_KEY);
    if (!raw) return DEFAULT_RULES;
    const parsed = JSON.parse(raw) as NotificationAppRule[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_RULES;
  } catch {
    return DEFAULT_RULES;
  }
}

function loadSavedHistory(): BandNotificationItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BandNotificationItem[];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function currentTimeStr(): string {
  return new Date().toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function maybeFireBrowserNotification(title: string, body: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return;
  }
  try {
    new Notification(title, { body, silent: false });
  } catch {
    // Ignore restricted iframe notification instantiation errors
  }
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [activeSection, setActiveSection] = useState<AppSection>('navigation');
  const [bandScreenMode, setBandScreenMode] = useState<BandScreenMode>('navigation');
  const [buzzKey, setBuzzKey] = useState(0);

  // Route & Navigation State
  const [route, setRoute] = useState<ActiveRouteData | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [distanceToNextTurnMeters, setDistanceToNextTurnMeters] = useState<number | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isGpsTracking, setIsGpsTracking] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Notifications & Rules State
  const [rules, setRules] = useState<NotificationAppRule[]>(loadSavedRules);
  const [history, setHistory] = useState<BandNotificationItem[]>(loadSavedHistory);
  const [activeNotification, setActiveNotification] = useState<BandNotificationItem | null>(null);
  const notifReturnTimerRef = useRef<number | null>(null);

  // BLE Device State
  const [bleState, setBleState] = useState<BleDeviceState>(() => ({
    supported: isWebBluetoothSupported(),
    status: 'disconnected',
    deviceName: null,
    deviceId: null,
    batteryLevel: null,
    hasAlertNotificationService: false,
    hasImmediateAlertService: false,
    lastError: null,
    lastSyncAt: null,
  }));
  const [packetLogs, setPacketLogs] = useState<BlePacketLog[]>([]);

  // Quota banner listener (Demo Key defense)
  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Persist rules & history locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_RULES_KEY, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }, [rules]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const appendPacketLog = useCallback(
    (entry: Omit<BlePacketLog, 'id' | 'timestamp'>) => {
      setPacketLogs((prev) =>
        [
          {
            ...entry,
            id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: currentTimeStr(),
          },
          ...prev,
        ].slice(0, 25)
      );
    },
    []
  );

  const pushStepToBand = useCallback(
    async (targetRoute: ActiveRouteData, stepIdx: number, overrideDist?: number) => {
      const step = targetRoute.steps[stepIdx];
      if (!step) return;
      const dist = overrideDist ?? step.distanceMeters;

      setBuzzKey((k) => k + 1);
      setBandScreenMode('navigation');

      const result = await dispatchNavigationStepToBand(step, dist);
      const symbol = getManeuverSymbol(step.maneuver);
      const summaryText = `${symbol} ${formatDistanceEs(dist)} — ${step.instruction}`;

      maybeFireBrowserNotification(
        `${symbol} ${formatDistanceEs(dist)} · Google Maps`,
        step.instruction
      );

      appendPacketLog({
        type: 'navigation',
        summary: summaryText,
        bytes: result.bytes,
        transport: result.deliveredViaBle ? 'BLE GATT' : 'Simulador Local',
      });

      setHistory((prev) =>
        [
          {
            id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            appId: 'maps' as const,
            appName: 'Google Maps',
            sender: `${symbol} ${formatDistanceEs(dist)}`,
            message: step.instruction,
            timestamp: currentTimeStr(),
            delivery: result.deliveredViaBle ? ('ble' as const) : ('preview' as const),
            vibration: step.maneuver.includes('LEFT') ? ('triple' as const) : ('double' as const),
            isNavigationAlert: true,
          },
          ...prev,
        ].slice(0, 30)
      );

      if (result.deliveredViaBle) {
        setBleState((prev) => ({ ...prev, lastSyncAt: currentTimeStr() }));
      }
    },
    [appendPacketLog]
  );

  const handleRouteComputed = useCallback((computed: ActiveRouteData | null) => {
    setRoute(computed);
    setCurrentStepIndex(0);
    setIsSimulating(false);
    setIsNavigating(false);
    if (computed && computed.steps.length > 0) {
      setDistanceToNextTurnMeters(computed.steps[0].distanceMeters);
      setBandScreenMode('navigation');
    } else {
      setDistanceToNextTurnMeters(null);
    }
  }, []);

  const handleSelectStep = useCallback(
    (index: number, shouldDispatch = false) => {
      if (!route) return;
      const bounded = Math.max(0, Math.min(route.steps.length - 1, index));
      setCurrentStepIndex(bounded);
      const step = route.steps[bounded];
      setDistanceToNextTurnMeters(step ? step.distanceMeters : null);
      setBandScreenMode('navigation');
      if (shouldDispatch && step) {
        void pushStepToBand(route, bounded, step.distanceMeters);
      }
    },
    [route, pushStepToBand]
  );

  const handleToggleNavigation = useCallback(() => {
    if (!route) return;
    setIsNavigating((prev) => {
      const next = !prev;
      if (next) {
        void pushStepToBand(
          route,
          currentStepIndex,
          distanceToNextTurnMeters ?? route.steps[currentStepIndex]?.distanceMeters
        );
      } else {
        setIsSimulating(false);
      }
      return next;
    });
  }, [route, currentStepIndex, distanceToNextTurnMeters, pushStepToBand]);

  // Auto-simulation timer so user can preview turn-by-turn delivery on their Xiaomi Smart Band 11
  useEffect(() => {
    if (!isSimulating || !route || route.steps.length === 0) return;

    const timer = window.setInterval(() => {
      setCurrentStepIndex((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= route.steps.length) {
          setIsSimulating(false);
          return prevIdx;
        }
        const nextStep = route.steps[nextIdx];
        setDistanceToNextTurnMeters(nextStep.distanceMeters);
        void pushStepToBand(route, nextIdx, nextStep.distanceMeters);
        return nextIdx;
      });
    }, 4500);

    return () => window.clearInterval(timer);
  }, [isSimulating, route, pushStepToBand]);

  // Real GPS tracking via navigator.geolocation.watchPosition (explicitly toggled by user)
  useEffect(() => {
    if (!isGpsTracking) return;
    if (!navigator.geolocation) {
      setGpsError('Tu navegador no admite seguimiento GPS en tiempo real.');
      setIsGpsTracking(false);
      return;
    }

    setGpsError(null);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsLocation(coords);

        if (route && route.steps[currentStepIndex]?.endLatLng) {
          const dist = calculateHaversineMeters(
            coords,
            route.steps[currentStepIndex].endLatLng!
          );
          setDistanceToNextTurnMeters(Math.round(dist));
          if (dist < 30 && currentStepIndex < route.steps.length - 1) {
            const nextIdx = currentStepIndex + 1;
            setCurrentStepIndex(nextIdx);
            void pushStepToBand(route, nextIdx, route.steps[nextIdx].distanceMeters);
          }
        }
      },
      () => {
        setGpsError('No se pudo leer tu ubicación GPS. Revisa los permisos del navegador.');
        setIsGpsTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isGpsTracking, route, currentStepIndex, pushStepToBand]);

  const handleToggleSimulation = useCallback(() => {
    if (!route) return;
    setIsSimulating((prev) => {
      const next = !prev;
      if (next) {
        setIsNavigating(true);
        if (currentStepIndex >= route.steps.length - 1) {
          setCurrentStepIndex(0);
          setDistanceToNextTurnMeters(route.steps[0].distanceMeters);
          void pushStepToBand(route, 0, route.steps[0].distanceMeters);
        } else {
          void pushStepToBand(route, currentStepIndex);
        }
      }
      return next;
    });
  }, [route, currentStepIndex, pushStepToBand]);

  const handleToggleGpsTracking = useCallback(() => {
    setIsGpsTracking((prev) => !prev);
  }, []);

  // BLE Connect / Disconnect handlers
  const handleConnectBle = useCallback(async (filterXiaomiOnly = true) => {
    setBleState((prev) => ({
      ...prev,
      status: 'connecting',
      lastError: null,
    }));

    try {
      const connectedState = await connectXiaomiBand(() => {
        setBleState((prev) => ({
          ...prev,
          status: 'disconnected',
          lastError: 'La conexión Bluetooth con la Xiaomi Smart Band 11 se ha cerrado.',
        }));
      }, filterXiaomiOnly);
      setBleState(connectedState);
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.name === 'NotFoundError'
          ? 'Selección cancelada. Si no ves tu Xiaomi Smart Band 11, activa la visibilidad Bluetooth en Mi Fitness o prueba "Escanear cualquier dispositivo BLE".'
          : err instanceof Error
            ? err.message
            : 'No se pudo completar el emparejamiento Bluetooth.';
      setBleState((prev) => ({
        ...prev,
        status: 'error',
        lastError: msg,
      }));
    }
  }, []);

  const handleDisconnectBle = useCallback(() => {
    disconnectXiaomiBand();
    setBleState((prev) => ({
      ...prev,
      status: 'disconnected',
      deviceName: null,
      deviceId: null,
      batteryLevel: null,
      hasAlertNotificationService: false,
      hasImmediateAlertService: false,
      lastError: null,
    }));
  }, []);

  const handleTestVibration = useCallback(async () => {
    setBuzzKey((k) => k + 1);
    const sentViaBle = await triggerBandVibrationTest(2);
    appendPacketLog({
      type: 'vibration',
      summary: 'Pulso de prueba háptico (Nivel 2)',
      bytes: 1,
      transport: sentViaBle ? 'BLE GATT' : 'Simulador Local',
    });
  }, [appendPacketLog]);

  // Notification Rules & Dispatcher
  const handleUpdateRule = useCallback(
    (appId: NotificationAppId, patch: Partial<NotificationAppRule>) => {
      setRules((prev) =>
        prev.map((r) => (r.id === appId ? { ...r, ...patch } : r))
      );
    },
    []
  );

  const handleSendNotification = useCallback(
    async (params: {
      appId: NotificationAppId;
      sender: string;
      message: string;
    }) => {
      const rule = rules.find((r) => r.id === params.appId) ?? DEFAULT_RULES[1];
      if (!rule.enabled) {
        // Still allow previewing, or inform clearly by enabling rule briefly
      }

      const result = await dispatchNotificationToBand({
        categoryId: rule.bleCategoryId,
        title: `${rule.name}: ${params.sender}`,
        body: params.message,
        vibration: rule.vibration,
      });

      const newItem: BandNotificationItem = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        appId: rule.id,
        appName: rule.name,
        sender: params.sender,
        message: params.message,
        timestamp: currentTimeStr(),
        delivery: result.deliveredViaBle ? 'ble' : 'preview',
        vibration: rule.vibration,
      };

      setActiveNotification(newItem);
      setHistory((prev) => [newItem, ...prev].slice(0, 30));
      setBuzzKey((k) => k + 1);

      if (!isNavigating || rule.allowDuringNav) {
        setBandScreenMode('notification');
        if (notifReturnTimerRef.current) {
          window.clearTimeout(notifReturnTimerRef.current);
        }
        if (isNavigating) {
          notifReturnTimerRef.current = window.setTimeout(() => {
            setBandScreenMode('navigation');
          }, 6000);
        }
      }

      maybeFireBrowserNotification(`${rule.name} · ${params.sender}`, params.message);

      appendPacketLog({
        type: 'notification',
        summary: `${rule.name} (${params.sender}): ${params.message}`,
        bytes: result.bytes,
        transport: result.deliveredViaBle ? 'BLE GATT' : 'Simulador Local',
      });
    },
    [rules, isNavigating, appendPacketLog]
  );

  const handleDismissNotification = useCallback(() => {
    setActiveNotification(null);
    setBandScreenMode(route ? 'navigation' : 'watchface');
  }, [route]);

  const handleTopBarBleAction = useCallback(() => {
    if (bleState.status === 'connected') {
      handleDisconnectBle();
    } else {
      setActiveSection('bluetooth');
      void handleConnectBle(true);
    }
  }, [bleState.status, handleConnectBle, handleDisconnectBle]);

  const content = (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111318]">
      {/* Demo Key Quota Banner (Section 8 Case A) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-[#E4E7EC] sticky top-0 z-40">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('navigation')}
            className="font-display text-lg font-bold tracking-tight text-[#111318] whitespace-nowrap shrink-0 cursor-pointer"
          >
            BandNav 11
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            className="flex items-center gap-6 overflow-x-auto"
            aria-label="Navegación principal"
          >
            {(
              [
                { id: 'navigation', label: 'Google Maps' },
                { id: 'notifications', label: 'Notificaciones' },
                { id: 'bluetooth', label: 'Conexión BLE' },
              ] as const
            ).map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#111318]'
                      : 'text-[#667085] hover:text-[#111318]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#FF6900]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleTopBarBleAction}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                bleState.status === 'connected'
                  ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                  : 'bg-[#111318] text-white hover:bg-[#292D36]'
              }`}
            >
              {bleState.status === 'connected' ? (
                <>
                  <BluetoothConnected className="w-3.5 h-3.5" />
                  Desconectar
                </>
              ) : (
                <>
                  <Bluetooth className="w-3.5 h-3.5" />
                  Conectar Smart Band
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Companion Workspace */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start">
          {/* Primary Active Panel */}
          <div className="min-w-0">
            {activeSection === 'navigation' && (
              <MapsNavigationPanel
                route={route}
                onRouteComputed={handleRouteComputed}
                currentStepIndex={currentStepIndex}
                onSelectStep={handleSelectStep}
                isNavigating={isNavigating}
                onToggleNavigation={handleToggleNavigation}
                isSimulating={isSimulating}
                onToggleSimulation={handleToggleSimulation}
                isGpsTracking={isGpsTracking}
                onToggleGpsTracking={handleToggleGpsTracking}
                gpsLocation={gpsLocation}
                gpsError={gpsError}
                onSendCurrentStepToBand={() => {
                  if (route) {
                    void pushStepToBand(
                      route,
                      currentStepIndex,
                      distanceToNextTurnMeters ??
                        route.steps[currentStepIndex]?.distanceMeters
                    );
                  }
                }}
              />
            )}

            {activeSection === 'notifications' && (
              <NotificationsCenter
                rules={rules}
                onUpdateRule={handleUpdateRule}
                history={history}
                onClearHistory={() => setHistory([])}
                onSendNotification={(params) => {
                  void handleSendNotification(params);
                }}
              />
            )}

            {activeSection === 'bluetooth' && (
              <BluetoothConnectionPanel
                bleState={bleState}
                packetLogs={packetLogs}
                onConnect={(xiaomiOnly) => {
                  void handleConnectBle(xiaomiOnly);
                }}
                onDisconnect={handleDisconnectBle}
                onTestVibration={() => {
                  void handleTestVibration();
                }}
              />
            )}
          </div>

          {/* Persistent Xiaomi Smart Band 11 Hardware Focal Anchor */}
          <aside className="lg:sticky lg:top-24 space-y-5">
            <SmartBandDisplay
              screenMode={bandScreenMode}
              onScreenModeChange={setBandScreenMode}
              route={route}
              currentStepIndex={currentStepIndex}
              distanceToNextTurnMeters={distanceToNextTurnMeters}
              isNavigating={isNavigating}
              activeNotification={activeNotification}
              onDismissNotification={handleDismissNotification}
              bleState={bleState}
              buzzKey={buzzKey}
              onTestVibration={() => {
                void handleTestVibration();
              }}
            />
            <PWAInstallButton />
          </aside>
        </div>
      </main>
      <OfflineIndicator />
    </div>
  );

  if (!MAPS_API_KEY) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[#F6F7F9]">
        <div className="max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-6 text-center space-y-2">
          <h1 className="text-base font-semibold text-[#111318]">
            Falta la clave de Google Maps Platform
          </h1>
          <p className="text-sm text-[#667085]">
            Configura la variable de entorno VITE_GOOGLE_MAPS_API_KEY para habilitar el mapa y las indicaciones paso a paso.
          </p>
        </div>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="es" region="ES">
      {content}
    </APIProvider>
  );
}
