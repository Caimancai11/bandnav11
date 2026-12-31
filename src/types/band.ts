export type TravelModeKey = 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TWO_WHEELER';

export type VibrationPattern = 'single' | 'double' | 'triple' | 'long' | 'none';

export type BandScreenMode = 'navigation' | 'notification' | 'watchface';

export type AppSection = 'navigation' | 'notifications' | 'bluetooth';

export interface RouteStepData {
  id: string;
  index: number;
  maneuver: string;
  instruction: string;
  distanceMeters: number;
  distanceText: string;
  durationSeconds: number;
  startLatLng: { lat: number; lng: number } | null;
  endLatLng: { lat: number; lng: number } | null;
}

export interface ActiveRouteData {
  originLabel: string;
  destinationLabel: string;
  travelMode: TravelModeKey;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  steps: RouteStepData[];
}

export type NotificationAppId =
  | 'whatsapp'
  | 'telegram'
  | 'gmail'
  | 'calls'
  | 'sms'
  | 'calendar'
  | 'maps'
  | 'instagram';

export interface NotificationAppRule {
  id: NotificationAppId;
  name: string;
  category: 'Mensajería' | 'Comunicación' | 'Productividad' | 'Navegación';
  enabled: boolean;
  vibration: VibrationPattern;
  allowDuringNav: boolean;
  bleCategoryId: number;
  accentColor: string;
}

export interface BandNotificationItem {
  id: string;
  appId: NotificationAppId;
  appName: string;
  sender: string;
  message: string;
  timestamp: string;
  delivery: 'ble' | 'preview';
  vibration: VibrationPattern;
  isNavigationAlert?: boolean;
}

export interface BleDeviceState {
  supported: boolean;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  deviceName: string | null;
  deviceId: string | null;
  batteryLevel: number | null;
  hasAlertNotificationService: boolean;
  hasImmediateAlertService: boolean;
  lastError: string | null;
  lastSyncAt: string | null;
}

export interface BlePacketLog {
  id: string;
  timestamp: string;
  type: 'navigation' | 'notification' | 'vibration';
  summary: string;
  bytes: number;
  transport: 'BLE GATT' | 'Simulador Local';
}

// Minimal Web Bluetooth API typings for browser environments
export interface WebBluetoothRemoteGATTCharacteristic {
  writeValue(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
  readValue(): Promise<DataView>;
}

export interface WebBluetoothRemoteGATTService {
  getCharacteristic(
    characteristic: string | number
  ): Promise<WebBluetoothRemoteGATTCharacteristic>;
}

export interface WebBluetoothRemoteGATTServer {
  connected: boolean;
  connect(): Promise<WebBluetoothRemoteGATTServer>;
  disconnect(): void;
  getPrimaryService(
    service: string | number
  ): Promise<WebBluetoothRemoteGATTService>;
}

export interface WebBluetoothDevice extends EventTarget {
  id: string;
  name?: string;
  gatt?: WebBluetoothRemoteGATTServer;
}

export interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    requestDevice(options: {
      filters?: Array<{ namePrefix?: string; services?: Array<string | number> }>;
      acceptAllDevices?: boolean;
      optionalServices?: Array<string | number>;
    }): Promise<WebBluetoothDevice>;
  };
}
