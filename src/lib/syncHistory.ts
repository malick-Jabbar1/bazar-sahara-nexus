import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
// Sync history tracking for cross-device synchronization
export interface SyncHistoryEntry {
  id: string;
  timestamp: string;
  deviceId: string;
  eventType: 'sent' | 'received' | 'conflict_resolved' | 'full_sync' | 'manual_sync';
  dataType: string;
  recordCount: number;
  details?: string;
}

export interface RecentlySyncedRecord {
  id: string;
  dataType: string;
  syncedAt: string;
  source: 'local' | 'remote';
}

const STORAGE_KEY = 'bazar-sahara-sync-history';
const RECENT_SYNCED_KEY = 'bazar-sahara-recent-synced';
const MAX_HISTORY_ENTRIES = 100;
const MAX_RECENT_RECORDS = 50;
const RECENT_SYNC_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

class SyncHistoryManager {
  private history: SyncHistoryEntry[] = [];
  private recentlySynced: RecentlySyncedRecord[] = [];
  private listeners: Set<() => void> = new Set();

  constructor() {
    window.addEventListener("store-context-changed", () => { this.history = []; this.recentlySynced = []; this.loadFromStorage(); });
    this.loadFromStorage();
  }

  private loadFromStorage() {
    try {
      const stored = storeDeviceStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.history = JSON.parse(stored);
      }
      const recentStored = storeDeviceStorage.getItem(RECENT_SYNCED_KEY);
      if (recentStored) {
        this.recentlySynced = JSON.parse(recentStored);
      }
    } catch (error) {
      console.warn('Failed to load sync history:', error);
    }
  }

  private saveToStorage() {
    try {
      storeDeviceStorage.setItem(STORAGE_KEY, JSON.stringify(this.history.slice(0, MAX_HISTORY_ENTRIES)));
      storeDeviceStorage.setItem(RECENT_SYNCED_KEY, JSON.stringify(this.recentlySynced.slice(0, MAX_RECENT_RECORDS)));
    } catch (error) {
      console.warn('Failed to save sync history:', error);
    }
  }

  addEntry(entry: Omit<SyncHistoryEntry, 'id' | 'timestamp'>) {
    const newEntry: SyncHistoryEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
    };
    
    this.history.unshift(newEntry);
    
    // Trim to max entries
    if (this.history.length > MAX_HISTORY_ENTRIES) {
      this.history = this.history.slice(0, MAX_HISTORY_ENTRIES);
    }
    
    this.saveToStorage();
    this.notifyListeners();
  }

  markRecordSynced(recordId: string, dataType: string, source: 'local' | 'remote') {
    // Remove existing entry for this record
    this.recentlySynced = this.recentlySynced.filter(r => !(r.id === recordId && r.dataType === dataType));
    
    // Add new entry
    this.recentlySynced.unshift({
      id: recordId,
      dataType,
      syncedAt: new Date().toISOString(),
      source,
    });
    
    // Trim to max
    if (this.recentlySynced.length > MAX_RECENT_RECORDS) {
      this.recentlySynced = this.recentlySynced.slice(0, MAX_RECENT_RECORDS);
    }
    
    this.saveToStorage();
    this.notifyListeners();
  }

  isRecentlySynced(recordId: string, dataType: string): boolean {
    const record = this.recentlySynced.find(r => r.id === recordId && r.dataType === dataType);
    if (!record) return false;
    
    const syncTime = new Date(record.syncedAt).getTime();
    const now = Date.now();
    
    return (now - syncTime) < RECENT_SYNC_THRESHOLD_MS;
  }

  getRecentSyncSource(recordId: string, dataType: string): 'local' | 'remote' | null {
    const record = this.recentlySynced.find(r => r.id === recordId && r.dataType === dataType);
    if (!record) return null;
    
    const syncTime = new Date(record.syncedAt).getTime();
    const now = Date.now();
    
    if ((now - syncTime) < RECENT_SYNC_THRESHOLD_MS) {
      return record.source;
    }
    
    return null;
  }

  getHistory(): SyncHistoryEntry[] {
    return [...this.history];
  }

  getRecentHistory(count: number = 20): SyncHistoryEntry[] {
    return this.history.slice(0, count);
  }

  clearHistory() {
    this.history = [];
    this.recentlySynced = [];
    this.saveToStorage();
    this.notifyListeners();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    this.listeners.forEach(listener => {
      try {
        listener();
      } catch (error) {
        console.error('Error in sync history listener:', error);
      }
    });
  }
}

export const syncHistoryManager = new SyncHistoryManager();
