import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
// Push notifications for sync events
type NotificationCallback = (notification: SyncNotification) => void;

export interface SyncNotification {
  id: string;
  title: string;
  message: string;
  type: 'sync' | 'conflict' | 'offline' | 'online';
  timestamp: string;
  read: boolean;
}

const NOTIFICATIONS_KEY = 'bazar-sahara-notifications';
const MAX_NOTIFICATIONS = 50;

class PushNotificationManager {
  private notifications: SyncNotification[] = [];
  private listeners: Set<NotificationCallback> = new Set();
  private permissionGranted: boolean = false;

  constructor() {
    window.addEventListener("store-context-changed", () => { this.notifications = []; this.loadNotifications(); });
    this.loadNotifications();
    this.requestPermission();
  }

  private loadNotifications() {
    try {
      const stored = storeDeviceStorage.getItem(NOTIFICATIONS_KEY);
      if (stored) {
        this.notifications = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load notifications:', error);
      this.notifications = [];
    }
  }

  private saveNotifications() {
    try {
      storeDeviceStorage.setItem(
        NOTIFICATIONS_KEY,
        JSON.stringify(this.notifications.slice(0, MAX_NOTIFICATIONS))
      );
    } catch (error) {
      console.warn('Failed to save notifications:', error);
    }
  }

  async requestPermission(): Promise<boolean> {
    if (!('Notification' in window)) {
      console.log('This browser does not support notifications');
      return false;
    }

    if (Notification.permission === 'granted') {
      this.permissionGranted = true;
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      this.permissionGranted = permission === 'granted';
      return this.permissionGranted;
    }

    return false;
  }

  notify(
    title: string,
    message: string,
    type: SyncNotification['type'] = 'sync',
    showBrowserNotification: boolean = true
  ) {
    const notification: SyncNotification = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title,
      message,
      type,
      timestamp: new Date().toISOString(),
      read: false,
    };

    this.notifications.unshift(notification);
    
    // Trim to max
    if (this.notifications.length > MAX_NOTIFICATIONS) {
      this.notifications = this.notifications.slice(0, MAX_NOTIFICATIONS);
    }

    this.saveNotifications();
    this.notifyListeners(notification);

    // Show browser notification if permitted and requested
    if (showBrowserNotification && this.permissionGranted && document.hidden) {
      this.showBrowserNotification(title, message, type);
    }
  }

  private showBrowserNotification(
    title: string,
    body: string,
    type: SyncNotification['type']
  ) {
    const iconMap = {
      sync: '🔄',
      conflict: '⚠️',
      offline: '📴',
      online: '📶',
    };

    try {
      new Notification(`${iconMap[type]} ${title}`, {
        body,
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'sync-notification',
        requireInteraction: false,
        silent: type === 'sync', // Silent for regular syncs
      });
    } catch (error) {
      console.warn('Failed to show browser notification:', error);
    }
  }

  // Convenience methods for common notifications
  notifyDataSynced(dataType: string, count: number, fromDevice: string) {
    this.notify(
      'Data Synced',
      `Received ${count} ${dataType} from another device`,
      'sync'
    );
  }

  notifyConflictResolved(dataType: string, resolution: 'local' | 'remote') {
    this.notify(
      'Conflict Resolved',
      `${dataType} conflict resolved using ${resolution} version`,
      'conflict'
    );
  }

  notifyOffline() {
    this.notify(
      'You\'re Offline',
      'Changes will be saved locally and synced when you\'re back online',
      'offline'
    );
  }

  notifyOnline(pendingCount: number) {
    if (pendingCount > 0) {
      this.notify(
        'Back Online',
        `Syncing ${pendingCount} pending changes...`,
        'online'
      );
    } else {
      this.notify(
        'Back Online',
        'All data is up to date',
        'online'
      );
    }
  }

  getAll(): SyncNotification[] {
    return [...this.notifications];
  }

  getUnread(): SyncNotification[] {
    return this.notifications.filter(n => !n.read);
  }

  getUnreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  markAsRead(id: string) {
    const notification = this.notifications.find(n => n.id === id);
    if (notification) {
      notification.read = true;
      this.saveNotifications();
    }
  }

  markAllAsRead() {
    this.notifications.forEach(n => (n.read = true));
    this.saveNotifications();
  }

  clearAll() {
    this.notifications = [];
    this.saveNotifications();
  }

  subscribe(listener: NotificationCallback): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners(notification: SyncNotification) {
    this.listeners.forEach(listener => {
      try {
        listener(notification);
      } catch (error) {
        console.error('Error in notification listener:', error);
      }
    });
  }
}

export const pushNotificationManager = new PushNotificationManager();
