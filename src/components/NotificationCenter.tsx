import React, { useEffect, useState } from 'react';
import { Bell, BellRing, Check, X } from 'lucide-react';
import { AppNotification } from '../types';
import { markNotificationRead } from '../services/firestoreService';
import {
  DEVICE_NOTIF_CHANGE_EVENT,
  DeviceNotificationStatus,
  getDeviceNotificationPermission,
  isDeviceNotificationsEnabled,
  requestDeviceNotificationPermission,
  setDeviceNotificationsEnabled,
} from '../utils/deviceNotifications';

interface NotificationCenterProps {
  notifications: AppNotification[];
  currentUserId: string;
  onSelectNotification?: (notification: AppNotification) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  notifications,
  currentUserId,
  onSelectNotification,
}) => {
  const [open, setOpen] = useState(false);
  const [devicePerm, setDevicePerm] = useState<DeviceNotificationStatus>(() =>
    getDeviceNotificationPermission()
  );
  const [deviceEnabled, setDeviceEnabled] = useState<boolean>(() =>
    isDeviceNotificationsEnabled()
  );
  const [requestingPerm, setRequestingPerm] = useState(false);

  useEffect(() => {
    const sync = () => {
      setDevicePerm(getDeviceNotificationPermission());
      setDeviceEnabled(isDeviceNotificationsEnabled());
    };
    window.addEventListener(DEVICE_NOTIF_CHANGE_EVENT, sync);
    return () => window.removeEventListener(DEVICE_NOTIF_CHANGE_EVENT, sync);
  }, []);

  const unread = notifications.filter(
    (n) => !(n.readBy || []).includes(currentUserId)
  );

  const handleMarkAllRead = async () => {
    await Promise.all(
      unread.slice(0, 10).map((n) => markNotificationRead(n, currentUserId))
    );
  };

  const handleNotificationClick = (n: AppNotification) => {
    void markNotificationRead(n, currentUserId);
    setOpen(false);
    onSelectNotification?.(n);
  };

  const handleToggleDeviceNotifications = async () => {
    if (devicePerm === 'unsupported' || devicePerm === 'denied' || requestingPerm) {
      return;
    }
    if (devicePerm === 'default') {
      setRequestingPerm(true);
      try {
        const res = await requestDeviceNotificationPermission();
        setDevicePerm(res);
        setDeviceEnabled(res === 'granted');
      } finally {
        setRequestingPerm(false);
      }
      return;
    }
    const next = !deviceEnabled;
    setDeviceNotificationsEnabled(next);
    setDeviceEnabled(next);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notificações em tempo real"
        className="relative p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unread.length > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#E11D23] text-white text-[11px] font-bold font-mono-num flex items-center justify-center">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <span className="text-sm font-bold text-slate-900">
                Notificações ({unread.length} novas)
              </span>
              <div className="flex items-center gap-2">
                {unread.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs font-semibold text-[#23388F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Marcar lidas
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {devicePerm !== 'unsupported' && (
              <div className="px-4 py-2.5 border-b border-slate-200 bg-blue-50/50 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <BellRing
                    className={`w-4 h-4 shrink-0 ${
                      devicePerm === 'granted' && deviceEnabled
                        ? 'text-emerald-600'
                        : 'text-[#23388F]'
                    }`}
                  />
                  <span className="text-[11px] font-semibold text-slate-700 leading-tight">
                    {devicePerm === 'denied'
                      ? 'Alertas bloqueados no navegador'
                      : devicePerm === 'granted' && deviceEnabled
                      ? 'Alertas ativos neste aparelho'
                      : 'Receber avisos neste aparelho'}
                  </span>
                </div>
                {devicePerm !== 'denied' && (
                  <button
                    type="button"
                    disabled={requestingPerm}
                    onClick={() => void handleToggleDeviceNotifications()}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition-colors disabled:opacity-60 ${
                      devicePerm === 'granted' && deviceEnabled
                        ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-[#23388F] text-white hover:bg-[#1a2c73]'
                    }`}
                  >
                    {requestingPerm
                      ? 'Ativando...'
                      : devicePerm === 'granted' && deviceEnabled
                      ? 'Desativar'
                      : 'Ativar'}
                  </button>
                )}
              </div>
            )}

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Nenhuma notificação recente.
                </div>
              ) : (
                notifications.slice(0, 15).map((n) => {
                  const isUnread = !(n.readBy || []).includes(currentUserId);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left px-4 py-3 transition-colors hover:bg-slate-50 cursor-pointer ${
                        isUnread ? 'bg-blue-50/40' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {n.title}
                        </span>
                        {isUnread && (
                          <span className="text-[11px] font-semibold text-[#E11D23] shrink-0">
                            Nova
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {n.body}
                      </p>
                      <p className="text-[10px] font-semibold text-[#23388F] mt-1">
                        Clique para abrir
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
