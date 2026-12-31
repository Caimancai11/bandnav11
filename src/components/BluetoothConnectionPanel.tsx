import React from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  CheckCircle2,
  Search,
  Vibrate,
} from 'lucide-react';
import { BleDeviceState, BlePacketLog } from '../types/band';

interface BluetoothConnectionPanelProps {
  bleState: BleDeviceState;
  packetLogs: BlePacketLog[];
  onConnect: (filterXiaomiOnly: boolean) => void;
  onDisconnect: () => void;
  onTestVibration: () => void;
}

export const BluetoothConnectionPanel: React.FC<BluetoothConnectionPanelProps> = ({
  bleState,
  packetLogs,
  onConnect,
  onDisconnect,
  onTestVibration,
}) => {
  const isConnected = bleState.status === 'connected';
  const isConnecting = bleState.status === 'connecting';

  return (
    <div className="space-y-6">
      {/* Main BLE Pairing Panel */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#111318] tracking-tight text-balance">
              Conexión Bluetooth BLE con Xiaomi Smart Band 11
            </h1>
            <p className="text-sm text-[#667085] mt-1 max-w-2xl">
              Enlaza tu pulsera directamente desde Google Chrome o Microsoft Edge mediante Web Bluetooth para transmitir indicaciones de Google Maps y alertas GATT en tiempo real.
            </p>
          </div>
        </div>

        {/* Current Link Summary */}
        <div className="mt-6 pt-5 border-t border-[#EAECF0] grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <div className="text-xs text-[#667085]">Estado del enlace</div>
            <div className="mt-1 flex items-center gap-2 text-sm font-semibold text-[#111318]">
              {isConnected ? (
                <>
                  <BluetoothConnected className="w-4 h-4 text-[#16A34A]" />
                  <span>Conectada</span>
                </>
              ) : (
                <>
                  <BluetoothOff className="w-4 h-4 text-[#667085]" />
                  <span>{isConnecting ? 'Buscando...' : 'Sin vincular'}</span>
                </>
              )}
            </div>
            <div className="text-xs text-[#667085] mt-0.5 truncate">
              {bleState.deviceName ?? 'Modo vista previa interactiva'}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#667085]">Servicios GATT detectados</div>
            <div className="mt-1 text-sm font-semibold text-[#111318] font-mono tabular-nums">
              {isConnected
                ? [
                    bleState.hasAlertNotificationService ? '0x1811' : null,
                    bleState.hasImmediateAlertService ? '0x1802' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Solo perfil básico'
                : '0x1811 · 0x1802 · 0xFEE0'}
            </div>
            <div className="text-xs text-[#667085] mt-0.5">
              Alert Notification y vibración inmediata
            </div>
          </div>

          <div>
            <div className="text-xs text-[#667085]">Batería y última sincronización</div>
            <div className="mt-1 text-sm font-semibold text-[#111318] font-mono tabular-nums">
              {bleState.batteryLevel !== null ? `${bleState.batteryLevel}%` : '--'}
              {bleState.lastSyncAt ? ` · ${bleState.lastSyncAt}` : ''}
            </div>
            <div className="text-xs text-[#667085] mt-0.5">
              {bleState.supported
                ? 'Navegador compatible con Web Bluetooth'
                : 'Web Bluetooth no disponible aquí'}
            </div>
          </div>
        </div>

        {bleState.lastError && (
          <div
            role="alert"
            className="mt-5 text-xs text-[#B42318] bg-[#FEF3F2] border border-[#FECDCA] rounded-lg px-4 py-3 leading-relaxed"
          >
            {bleState.lastError}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!isConnected ? (
            <>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onConnect(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#FF6900] hover:bg-[#E05C00] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bluetooth className="w-4 h-4" />
                {isConnecting ? 'Abriendo selector...' : 'Buscar Xiaomi Smart Band 11'}
              </button>

              <button
                type="button"
                disabled={isConnecting}
                onClick={() => onConnect(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#344054] border border-[#D0D5DD] hover:bg-[#F9FAFB] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                Escanear cualquier dispositivo BLE
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onTestVibration}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111318] hover:bg-[#292D36] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Vibrate className="w-4 h-4" />
                Probar vibración en la pulsera
              </button>
              <button
                type="button"
                onClick={onDisconnect}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#B42318] border border-[#FECDCA] hover:bg-[#FEF3F2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Desconectar pulsera
              </button>
            </>
          )}
        </div>
      </section>

      {/* Setup Guide for Xiaomi Smart Band 11 & Mi Fitness */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-6">
        <h2 className="text-base font-semibold text-[#111318] mb-4">
          Cómo preparar tu Xiaomi Smart Band 11 para recibir indicaciones
        </h2>

        <ol className="space-y-4 text-sm text-[#344054]">
          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-[#FF6900] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#111318]">
                01. Activa la visibilidad Bluetooth en Mi Fitness:
              </span>{' '}
              Abre la app oficial Mi Fitness en tu teléfono, entra en{' '}
              <span className="font-medium text-[#111318]">
                Dispositivo &gt; Ajustes &gt; Detección / Visibilidad Bluetooth
              </span>{' '}
              y mantén la pulsera desbloqueada cerca del navegador.
            </div>
          </li>

          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-[#FF6900] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#111318]">
                02. Habilita notificaciones de navegador o puente en tu móvil:
              </span>{' '}
              En Android, abre esta aplicación desde Google Chrome, acepta el permiso de notificaciones web y activa el reenvío de Chrome dentro de{' '}
              <span className="font-medium text-[#111318]">
                Mi Fitness &gt; Notificaciones de aplicaciones
              </span>{' '}
              para que cada giro aparezca incluso si el firmware cifra el canal GATT directo.
            </div>
          </li>

          <li className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-[#FF6900] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#111318]">
                03. Inicia la navegación con GPS en vivo:
              </span>{' '}
              Cuando actives el seguimiento GPS en la pestaña Navegación, cada cambio de calle y aviso de proximidad enviará automáticamente el símbolo de giro (↰, ↱, ⟳, ↑), la distancia restante y el patrón de vibración.
            </div>
          </li>
        </ol>
      </section>

      {/* Real Packet Delivery Log */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EAECF0] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111318]">
            Paquetes transmitidos
          </h2>
          <span className="text-xs text-[#667085] font-mono tabular-nums">
            {packetLogs.length} registros
          </span>
        </div>

        {packetLogs.length === 0 ? (
          <div className="px-6 py-8 text-center text-xs text-[#667085]">
            Aún no se ha enviado ningún paquete. Prueba a vibrar la pulsera o iniciar una ruta.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAECF0] text-[#667085] bg-[#F9FAFB]">
                  <th className="py-2.5 px-6 font-medium">Hora</th>
                  <th className="py-2.5 px-4 font-medium">Contenido enviado</th>
                  <th className="py-2.5 px-4 font-medium">Canal</th>
                  <th className="py-2.5 px-6 font-medium text-right">Tamaño</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F7]">
                {packetLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-6 font-mono tabular-nums text-[#667085] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 px-4 text-[#111318] font-medium max-w-xs truncate">
                      {log.summary}
                    </td>
                    <td className="py-2.5 px-4 text-[#475467] whitespace-nowrap">
                      {log.transport}
                    </td>
                    <td className="py-2.5 px-6 font-mono tabular-nums text-[#667085] text-right whitespace-nowrap">
                      {log.bytes} B
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
