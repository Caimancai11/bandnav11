import {
  BleDeviceState,
  NavigatorWithBluetooth,
  RouteStepData,
  VibrationPattern,
  WebBluetoothDevice,
  WebBluetoothRemoteGATTCharacteristic,
} from '../types/band';

// Standard Bluetooth SIG & Xiaomi / Mi Band GATT UUIDs
const SERVICE_ALERT_NOTIFICATION = 0x1811;
const CHAR_NEW_ALERT = 0x2a46;

const SERVICE_IMMEDIATE_ALERT = 0x1802;
const CHAR_ALERT_LEVEL = 0x2a06;

const SERVICE_BATTERY = 0x180f;
const CHAR_BATTERY_LEVEL = 0x2a19;

const SERVICE_XIAOMI_MIBAND_MAIN = '0000fee0-0000-1000-8000-00805f9b34fb';
const SERVICE_XIAOMI_MIBAND_AUTH = '0000fee1-0000-1000-8000-00805f9b34fb';

// Bluetooth Alert Notification Service Category IDs
export const BLE_ALERT_CATEGORIES = {
  SIMPLE_ALERT: 0,
  EMAIL: 1,
  NEWS: 2,
  CALL: 3,
  MISSED_CALL: 4,
  SMS_MMS: 5,
  VOICE_MAIL: 6,
  SCHEDULE: 7,
  HIGH_PRIORITIZED: 8,
  INSTANT_MESSAGE: 9,
} as const;

let activeDevice: WebBluetoothDevice | null = null;
let newAlertChar: WebBluetoothRemoteGATTCharacteristic | null = null;
let immediateAlertChar: WebBluetoothRemoteGATTCharacteristic | null = null;

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithBluetooth;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export function getManeuverSymbol(maneuver: string): string {
  switch (maneuver) {
    case 'TURN_LEFT':
      return '↰';
    case 'TURN_SHARP_LEFT':
      return '↲';
    case 'TURN_SLIGHT_LEFT':
    case 'FORK_LEFT':
    case 'RAMP_LEFT':
      return '↖';
    case 'TURN_RIGHT':
      return '↱';
    case 'TURN_SHARP_RIGHT':
      return '↳';
    case 'TURN_SLIGHT_RIGHT':
    case 'FORK_RIGHT':
    case 'RAMP_RIGHT':
      return '↗';
    case 'UTURN_LEFT':
    case 'UTURN_RIGHT':
      return '↺';
    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return '⟳';
    case 'MERGE':
      return '⛙';
    case 'DESTINATION':
      return '◎';
    case 'STRAIGHT':
    case 'DEPART':
    default:
      return '↑';
  }
}

export function getManeuverLabelEs(maneuver: string): string {
  switch (maneuver) {
    case 'TURN_LEFT':
      return 'Gira a la izquierda';
    case 'TURN_SHARP_LEFT':
      return 'Giro cerrado izquierda';
    case 'TURN_SLIGHT_LEFT':
      return 'Mantente a la izquierda';
    case 'TURN_RIGHT':
      return 'Gira a la derecha';
    case 'TURN_SHARP_RIGHT':
      return 'Giro cerrado derecha';
    case 'TURN_SLIGHT_RIGHT':
      return 'Mantente a la derecha';
    case 'UTURN_LEFT':
    case 'UTURN_RIGHT':
      return 'Cambio de sentido';
    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return 'Toma la rotonda';
    case 'RAMP_LEFT':
      return 'Incorporación izquierda';
    case 'RAMP_RIGHT':
      return 'Incorporación derecha';
    case 'FORK_LEFT':
      return 'Bifurcación izquierda';
    case 'FORK_RIGHT':
      return 'Bifurcación derecha';
    case 'MERGE':
      return 'Incorpórate al carril';
    case 'DESTINATION':
      return 'Has llegado';
    case 'DEPART':
      return 'Inicio del trayecto';
    case 'STRAIGHT':
    default:
      return 'Continúa recto';
  }
}

export function formatDistanceEs(meters: number): string {
  if (meters < 1000) {
    const rounded = meters < 50 ? Math.max(5, Math.round(meters / 5) * 5) : Math.round(meters / 10) * 10;
    return `${rounded} m`;
  }
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatDurationEs(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} h ${rem} min` : `${hrs} h`;
}

export function calculateHaversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function triggerLocalHapticPattern(pattern: VibrationPattern): void {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    switch (pattern) {
      case 'single':
        navigator.vibrate([120]);
        break;
      case 'double':
        navigator.vibrate([110, 70, 110]);
        break;
      case 'triple':
        navigator.vibrate([90, 60, 90, 60, 90]);
        break;
      case 'long':
        navigator.vibrate([260]);
        break;
      default:
        break;
    }
  } catch {
    // Ignore browsers blocking vibration without direct gesture
  }
}

export async function connectXiaomiBand(
  onDisconnected: () => void,
  filterXiaomiOnly = false
): Promise<BleDeviceState> {
  if (!isWebBluetoothSupported()) {
    return {
      supported: false,
      status: 'error',
      deviceName: null,
      deviceId: null,
      batteryLevel: null,
      hasAlertNotificationService: false,
      hasImmediateAlertService: false,
      lastError:
        'Tu navegador actual no expone Web Bluetooth. Usa Google Chrome o Edge en Android, Windows o macOS para vincular tu Xiaomi Smart Band 11 físicamente.',
      lastSyncAt: null,
    };
  }

  const nav = navigator as NavigatorWithBluetooth;
  const optionalServices: Array<string | number> = [
    SERVICE_ALERT_NOTIFICATION,
    SERVICE_IMMEDIATE_ALERT,
    SERVICE_BATTERY,
    SERVICE_XIAOMI_MIBAND_MAIN,
    SERVICE_XIAOMI_MIBAND_AUTH,
  ];

  const device = await nav.bluetooth!.requestDevice(
    filterXiaomiOnly
      ? {
          filters: [
            { namePrefix: 'Xiaomi' },
            { namePrefix: 'Mi Smart Band' },
            { namePrefix: 'Mi Band' },
            { namePrefix: 'Smart Band' },
          ],
          optionalServices,
        }
      : {
          acceptAllDevices: true,
          optionalServices,
        }
  );

  activeDevice = device;
  newAlertChar = null;
  immediateAlertChar = null;

  device.addEventListener('gattserverdisconnected', () => {
    newAlertChar = null;
    immediateAlertChar = null;
    onDisconnected();
  });

  const server = await device.gatt?.connect();
  if (!server) {
    throw new Error('No se pudo abrir la sesión GATT con la pulsera.');
  }

  let batteryLevel: number | null = null;
  let hasAlertNotificationService = false;
  let hasImmediateAlertService = false;

  try {
    const alertService = await server.getPrimaryService(SERVICE_ALERT_NOTIFICATION);
    newAlertChar = await alertService.getCharacteristic(CHAR_NEW_ALERT);
    hasAlertNotificationService = true;
  } catch {
    hasAlertNotificationService = false;
  }

  try {
    const immService = await server.getPrimaryService(SERVICE_IMMEDIATE_ALERT);
    immediateAlertChar = await immService.getCharacteristic(CHAR_ALERT_LEVEL);
    hasImmediateAlertService = true;
  } catch {
    hasImmediateAlertService = false;
  }

  try {
    const batteryService = await server.getPrimaryService(SERVICE_BATTERY);
    const batteryChar = await batteryService.getCharacteristic(CHAR_BATTERY_LEVEL);
    const value = await batteryChar.readValue();
    batteryLevel = value.getUint8(0);
  } catch {
    batteryLevel = null;
  }

  return {
    supported: true,
    status: 'connected',
    deviceName: device.name || 'Xiaomi Smart Band 11',
    deviceId: device.id,
    batteryLevel,
    hasAlertNotificationService,
    hasImmediateAlertService,
    lastError: null,
    lastSyncAt: new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export function disconnectXiaomiBand(): void {
  if (activeDevice?.gatt?.connected) {
    activeDevice.gatt.disconnect();
  }
  activeDevice = null;
  newAlertChar = null;
  immediateAlertChar = null;
}

function buildNewAlertPayload(
  categoryId: number,
  title: string,
  body: string
): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  // Compact format optimized for 1.72" AMOLED band notification packets
  const cleanTitle = title.replace(/\s+/g, ' ').trim().slice(0, 28);
  const cleanBody = body.replace(/\s+/g, ' ').trim().slice(0, 88);
  const textBytes = encoder.encode(`${cleanTitle}\n${cleanBody}`);
  const buffer = new ArrayBuffer(2 + textBytes.length);
  const payload = new Uint8Array(buffer);
  payload[0] = categoryId & 0xff;
  payload[1] = 1; // 1 new alert
  payload.set(textBytes, 2);
  return payload;
}

export async function dispatchNotificationToBand(params: {
  categoryId: number;
  title: string;
  body: string;
  vibration: VibrationPattern;
}): Promise<{ deliveredViaBle: boolean; bytes: number }> {
  const payload = buildNewAlertPayload(params.categoryId, params.title, params.body);

  triggerLocalHapticPattern(params.vibration);

  if (activeDevice?.gatt?.connected && newAlertChar) {
    try {
      await newAlertChar.writeValue(payload);
      if (params.vibration !== 'none' && immediateAlertChar) {
        const level = params.vibration === 'long' || params.vibration === 'triple' ? 2 : 1;
        await immediateAlertChar.writeValue(new Uint8Array([level]));
      }
      return { deliveredViaBle: true, bytes: payload.byteLength };
    } catch (err) {
      console.warn('Error al escribir característica BLE New Alert:', err);
    }
  }

  return { deliveredViaBle: false, bytes: payload.byteLength };
}

export async function dispatchNavigationStepToBand(
  step: RouteStepData,
  remainingMeters: number
): Promise<{ deliveredViaBle: boolean; bytes: number }> {
  const symbol = getManeuverSymbol(step.maneuver);
  const distLabel = formatDistanceEs(remainingMeters);
  const title = `${symbol} ${distLabel} · Maps`;
  const body = step.instruction || getManeuverLabelEs(step.maneuver);

  const vibration: VibrationPattern =
    step.maneuver.includes('LEFT')
      ? 'triple'
      : step.maneuver.includes('RIGHT')
        ? 'double'
        : step.maneuver === 'DESTINATION'
          ? 'long'
          : 'single';

  return dispatchNotificationToBand({
    categoryId: BLE_ALERT_CATEGORIES.SIMPLE_ALERT,
    title,
    body,
    vibration,
  });
}

export async function triggerBandVibrationTest(level: 1 | 2 = 2): Promise<boolean> {
  triggerLocalHapticPattern(level === 2 ? 'double' : 'single');
  if (activeDevice?.gatt?.connected && immediateAlertChar) {
    try {
      await immediateAlertChar.writeValue(new Uint8Array([level]));
      return true;
    } catch (err) {
      console.warn('No se pudo activar la vibración BLE:', err);
    }
  }
  return false;
}
