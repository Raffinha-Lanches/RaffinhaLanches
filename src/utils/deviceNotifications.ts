const DEVICE_NOTIF_PREF_KEY = 'rafinha_device_notifications_enabled';
export const DEVICE_NOTIF_CHANGE_EVENT = 'rafinha-device-notif-change';

export type DeviceNotificationStatus =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

function emitDeviceNotifChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DEVICE_NOTIF_CHANGE_EVENT));
  }
}

export function isDeviceNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getDeviceNotificationPermission(): DeviceNotificationStatus {
  if (!isDeviceNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission as DeviceNotificationStatus;
  } catch {
    return 'unsupported';
  }
}

export function isDeviceNotificationsEnabled(): boolean {
  if (getDeviceNotificationPermission() !== 'granted') return false;
  try {
    const raw = localStorage.getItem(DEVICE_NOTIF_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setDeviceNotificationsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(DEVICE_NOTIF_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
  emitDeviceNotifChange();
}

export async function showDeviceNotification(params: {
  title: string;
  body: string;
  tag?: string;
  force?: boolean;
}): Promise<boolean> {
  if (!isDeviceNotificationSupported()) return false;
  const permission = getDeviceNotificationPermission();
  if (permission !== 'granted') return false;
  if (!params.force && !isDeviceNotificationsEnabled()) return false;

  const base = import.meta.env.BASE_URL || '/';
  const iconUrl = `${base}pwa-192x192.png`;
  const appUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${base}`
      : base;

  const options: NotificationOptions & { vibrate?: number[] } = {
    body: (params.body || '').slice(0, 200),
    icon: iconUrl,
    badge: iconUrl,
    tag: params.tag || `rafinha_${Date.now()}`,
    data: { url: appUrl },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(params.title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    const notif = new Notification(params.title, options);
    notif.onclick = () => {
      try {
        window.focus();
        notif.close();
      } catch {
        // Ignore focus errors
      }
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestDeviceNotificationPermission(): Promise<DeviceNotificationStatus> {
  if (!isDeviceNotificationSupported()) return 'unsupported';

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      setDeviceNotificationsEnabled(true);
      await showDeviceNotification({
        title: 'Rafinha Lanches · Alertas ativados',
        body: 'Você receberá avisos aqui quando seu pedido mudar de status ou chegar mensagem.',
        tag: 'rafinha_notif_welcome',
        force: true,
      });
    } else {
      emitDeviceNotifChange();
    }
    return result as DeviceNotificationStatus;
  } catch {
    return getDeviceNotificationPermission();
  }
}
