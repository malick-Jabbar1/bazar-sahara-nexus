import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
// Offline mode manager with change queuing and auto-sync on reconnection
import { syncHistoryManager } from './syncHistory';

export interface QueuedChange {
  id: string;
  type: 'create' | 'update' | 'delete';
  dataType: string;
  data: any;
  timestamp: string;
  retryCount: number;
}

const QUEUE_STORAGE_KEY = 'bazar-sahara-offline-queue';
const MAX_RETRY_COUNT = 5;

class OfflineManager {
  private queue: QueuedChange[] = [];
  private listeners: Set<(queue: QueuedChange[]) => void> = new Set();
  private isOnline: boolean = navigator.onLine;

  constructor() {
    window.addEventListener("store-context-changed", () => { this.queue = []; this.loadQueue(); });
    this.loadQueue();
    this.setupNetworkListeners();
  }

  private loadQueue() {
    try {
      const stored = storeDeviceStorage.getItem(QUEUE_STORAGE_KEY);
      if (stored) {
        this.queue = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('Failed to load offline queue:', error);
      this.queue = [];
    }
  }

  private saveQueue() {
    try {
      storeDeviceStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
    } catch (error) {
      console.warn('Failed to save offline queue:', error);
    }
  }

  private setupNetworkListeners() {
    window.addEventListener('online', () => {
      console.log('🟢 Network connection restored');
      this.isOnline = true;
      this.notifyListeners();
    });

    window.addEventListener('offline', () => {
      console.log('🔴 Network connection lost');
      this.isOnline = false;
      this.notifyListeners();
    });
  }

  addToQueue(change: Omit<QueuedChange, 'id' | 'timestamp' | 'retryCount'>) {
    const queuedChange: QueuedChange = {
      ...change,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      retryCount: 0,
    };

    // If same record exists in queue, replace it
    const existingIndex = this.queue.findIndex(
      q => q.dataType === change.dataType && 
           q.data?.id === change.data?.id
    );

    if (existingIndex >= 0) {
      this.queue[existingIndex] = queuedChange;
    } else {
      this.queue.push(queuedChange);
    }

    this.saveQueue();
    this.notifyListeners();

    syncHistoryManager.addEntry({
      deviceId: 'local',
      eventType: 'sent',
      dataType: change.dataType,
      recordCount: 1,
      details: `Queued ${change.type} for ${change.dataType} (offline)`,
    });

    return queuedChange;
  }

  getQueue(): QueuedChange[] {
    return [...this.queue];
  }

  getPendingCount(): number {
    return this.queue.length;
  }

  getQueueByDataType(dataType: string): QueuedChange[] {
    return this.queue.filter(q => q.dataType === dataType);
  }

  markAsSynced(changeIds: string[]) {
    this.queue = this.queue.filter(q => !changeIds.includes(q.id));
    this.saveQueue();
    this.notifyListeners();
  }

  incrementRetry(changeId: string): boolean {
    const change = this.queue.find(q => q.id === changeId);
    if (change) {
      change.retryCount++;
      if (change.retryCount >= MAX_RETRY_COUNT) {
        console.warn(`Change ${changeId} exceeded max retries, removing from queue`);
        this.queue = this.queue.filter(q => q.id !== changeId);
        this.saveQueue();
        this.notifyListeners();
        return false;
      }
      this.saveQueue();
      return true;
    }
    return false;
  }

  clearQueue() {
    this.queue = [];
    this.saveQueue();
    this.notifyListeners();
  }

  getIsOnline(): boolean {
    return this.isOnline;
  }

  subscribe(listener: (queue: QueuedChange[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener(this.queue);
      } catch (error) {
        console.error('Error in offline queue listener:', error);
      }
    });
  }
}

export const offlineManager = new OfflineManager();
