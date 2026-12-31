import React, { useState } from 'react';
import { Bell, Send, Trash2 } from 'lucide-react';
import {
  BandNotificationItem,
  NotificationAppId,
  NotificationAppRule,
  VibrationPattern,
} from '../types/band';

interface NotificationsCenterProps {
  rules: NotificationAppRule[];
  onUpdateRule: (
    appId: NotificationAppId,
    patch: Partial<NotificationAppRule>
  ) => void;
  history: BandNotificationItem[];
  onClearHistory: () => void;
  onSendNotification: (params: {
    appId: NotificationAppId;
    sender: string;
    message: string;
  }) => void;
}

const VIBRATION_LABELS: Record<VibrationPattern, string> = {
  single: '1 pulso',
  double: '2 pulsos',
  triple: '3 pulsos',
  long: 'Pulso largo',
  none: 'Silencio',
};

export const NotificationsCenter: React.FC<NotificationsCenterProps> = ({
  rules,
  onUpdateRule,
  history,
  onClearHistory,
  onSendNotification,
}) => {
  const [selectedApp, setSelectedApp] = useState<NotificationAppId>('whatsapp');
  const [sender, setSender] = useState('Laura Martínez');
  const [message, setMessage] = useState('¿Llegas en 10 minutos? Ya estamos en la entrada.');
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );
  const [filterText, setFilterText] = useState('');

  const handleRequestBrowserNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setBrowserPerm(result);
    } catch {
      // Ignore permission errors in restricted iframes
    }
  };

  const handleSubmitTest = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSender = sender.trim() || 'Contacto';
    const cleanMsg = message.trim() || 'Notificación de prueba';
    onSendNotification({
      appId: selectedApp,
      sender: cleanSender,
      message: cleanMsg,
    });
  };

  const filteredRules = rules.filter(
    (r) =>
      r.name.toLowerCase().includes(filterText.toLowerCase()) ||
      r.category.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Quick Test Notification Composer */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h1 className="text-xl font-semibold text-[#111318] tracking-tight text-balance">
              Centro de notificaciones para la Smart Band 11
            </h1>
            <p className="text-sm text-[#667085] mt-1">
              Elige qué aplicaciones reenvían alertas a tu muñeca, personaliza la vibración y prueba cómo se leen en la pantalla AMOLED.
            </p>
          </div>

          {browserPerm !== 'unsupported' && browserPerm !== 'granted' && (
            <button
              type="button"
              onClick={() => void handleRequestBrowserNotifications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#344054] border border-[#D0D5DD] hover:bg-[#F9FAFB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Activar alertas web
            </button>
          )}
        </div>

        <form onSubmit={handleSubmitTest} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="notif-app"
                className="block text-xs font-medium text-[#344054] mb-1.5"
              >
                Aplicación origen
              </label>
              <select
                id="notif-app"
                value={selectedApp}
                onChange={(e) => setSelectedApp(e.target.value as NotificationAppId)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111318] focus:outline-none focus:border-[#FF6900] focus:ring-2 focus:ring-[#FF6900]/15"
              >
                {rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="notif-sender"
                className="block text-xs font-medium text-[#344054] mb-1.5"
              >
                Remitente o título
              </label>
              <input
                id="notif-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                maxLength={40}
                placeholder="Ej. Carlos, Grupo Familia, Recordatorio..."
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111318] focus:outline-none focus:border-[#FF6900] focus:ring-2 focus:ring-[#FF6900]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="notif-body"
              className="block text-xs font-medium text-[#344054] mb-1.5"
            >
              Texto de la notificación
            </label>
            <input
              id="notif-body"
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={120}
              placeholder="Escribe el mensaje que verás en la pulsera..."
              className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#111318] focus:outline-none focus:border-[#FF6900] focus:ring-2 focus:ring-[#FF6900]/15"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#667085]">
              Si tu pulsera está vinculada por Bluetooth BLE, la alerta se transmite al instante mediante GATT 0x1811.
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#FF6900] hover:bg-[#E05C00] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Enviar a la pulsera
            </button>
          </div>
        </form>
      </section>

      {/* Per-App Forwarding Rules Table */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EAECF0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">
              Filtros y vibración por aplicación
            </h2>
            <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
              {rules.filter((r) => r.enabled).length} de {rules.length} aplicaciones activas
            </p>
          </div>

          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filtrar aplicación..."
            aria-label="Filtrar aplicación"
            className="h-9 px-3 text-xs bg-[#F9FAFB] border border-[#D0D5DD] rounded-lg text-[#111318] placeholder:text-[#98A2B3] focus:outline-none focus:border-[#FF6900] w-full sm:w-52"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EAECF0] text-xs font-medium text-[#667085] bg-[#F9FAFB]">
                <th className="py-3 px-6">Aplicación</th>
                <th className="py-3 px-4">Patrón háptico</th>
                <th className="py-3 px-4">Durante ruta</th>
                <th className="py-3 px-6 text-right">Reenvío</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7] text-sm">
              {filteredRules.map((rule) => (
                <tr key={rule.id} className="hover:bg-[#F9FAFB]/70 transition-colors">
                  <td className="py-3 px-6">
                    <div className="font-medium text-[#111318]">{rule.name}</div>
                    <div className="text-xs text-[#667085]">{rule.category}</div>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`Patrón háptico para ${rule.name}`}
                      value={rule.vibration}
                      onChange={(e) =>
                        onUpdateRule(rule.id, {
                          vibration: e.target.value as VibrationPattern,
                        })
                      }
                      className="h-8 px-2.5 text-xs bg-white border border-[#D0D5DD] rounded-md text-[#344054] focus:outline-none focus:border-[#FF6900]"
                    >
                      {(Object.keys(VIBRATION_LABELS) as VibrationPattern[]).map(
                        (pattern) => (
                          <option key={pattern} value={pattern}>
                            {VIBRATION_LABELS[pattern]}
                          </option>
                        )
                      )}
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRule(rule.id, {
                          allowDuringNav: !rule.allowDuringNav,
                        })
                      }
                      className={`text-xs font-medium transition-colors cursor-pointer ${
                        rule.allowDuringNav
                          ? 'text-[#15803D]'
                          : 'text-[#667085] hover:text-[#111318]'
                      }`}
                    >
                      {rule.allowDuringNav ? 'Superponer sobre mapa' : 'Silenciar en ruta'}
                    </button>
                  </td>
                  <td className="py-3 px-6 text-right">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      aria-label={`Activar notificaciones de ${rule.name}`}
                      onClick={() => onUpdateRule(rule.id, { enabled: !rule.enabled })}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                        rule.enabled ? 'bg-[#FF6900]' : 'bg-[#D0D5DD]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          rule.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Dispatched Notifications Log */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EAECF0] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">
              Historial enviado a la pulsera
            </h2>
            <p className="text-xs text-[#667085] mt-0.5 tabular-nums">
              {history.length} alertas registradas en este dispositivo
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] hover:text-[#B42318] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#344054]">
              Todavía no se ha enviado ninguna alerta
            </p>
            <p className="text-xs text-[#667085] mt-1">
              Usa el formulario superior o inicia una ruta de Google Maps para ver los envíos aquí.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F2F4F7] max-h-72 overflow-y-auto">
            {history.map((item) => (
              <li
                key={item.id}
                className="px-6 py-3 flex items-start justify-between gap-4 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs text-[#667085]">
                    <span className="font-medium text-[#111318]">{item.appName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{item.sender}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.delivery === 'ble' ? 'Enviado por BLE' : 'Vista previa'}
                    </span>
                  </div>
                  <p className="text-sm text-[#344054] mt-0.5 truncate">
                    {item.message}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#667085] shrink-0">
                  {item.timestamp}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
